// Off-line Chromium comparison. Only the in-memory test page is instrumented.
// Do not compare these software renderer timings with a physical iPad.
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const game = process.env.GAME_HTML || 'AstraCity.html'
const seconds = +(process.env.SAMPLE_SECONDS || 60),
  warmup = +(process.env.WARMUP || 15)
const repeats = +(process.env.REPEATS || 3)
const scenes = (process.env.SCENES || 'hall,stairs,platform,chase').split(',')
const headings = { hall: 0, stairs: Math.PI / 2, platform: 0, chase: 0, street: Math.PI / 2, coach: -Math.PI / 2 }
for (const scene of scenes) assert(Object.hasOwn(headings, scene), 'Unknown scene ' + scene)
const raw = readFileSync(game, 'utf8')
const found = [...raw.matchAll(/([\w$]+)\.setPixelRatio\(/g)].at(-1)
assert(found)
const html = (
  raw.slice(0, found.index) + raw.slice(found.index).replace('.setPixelRatio(', '.setPixelRatio(0.85||')
).replace(/;([\w$]+)\.onSound=/, ';window.subject=$1;window.rend=' + found[1] + ';$1.onSound=')
const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  })
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(String(e))
  })
  await page.route('http://astra.test/', (r) => r.fulfill({ contentType: 'text/html', body: html }))
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (f) =>
      raf((t) => {
        if (window.prepareFrame) window.prepareFrame(t)
        const begin = performance.now()
        f(t)
        if (window.measureFrame) window.measureFrame(t, performance.now() - begin)
      })
  })
  await page.goto('http://astra.test/')
  await page.tap('#play', { force: true })
  await page.waitForFunction(() => !!window.subject && !!window.rend, null, { timeout: 15000 })
  for (const scene of scenes)
    for (let repeat = 1; repeat <= repeats; repeat++) {
      const result = await page.evaluate(
        ({ scene, heading, warmup, seconds }) =>
          new Promise((resolve) => {
            const s = window.subject,
              r = window.rend
            s.reset()
            let seed = 1846
            s.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
            s.onSound = () => {}
            const at = (x, z, angle) => {
              Object.assign(s.player, { x, z, yaw: angle })
              s.camera = angle
            }
            const setup = () => {
              if (scene === 'stairs') {
                at(-8, 3.65, 0)
                for (let i = 0; i < 79; i++) s.step(1 / 60, 0, -1)
                if (!s.player.stair) throw Error('stair fixture failed')
              }
              if (scene === 'platform') at(0, -93.4, 0)
              if (scene === 'street') at(-25, -129, heading)
              if (scene === 'coach') {
                if (!s.train) throw Error('This version has no accessible coach')
                at(4, -96.02, heading)
              }
              if (scene === 'chase') {
                at(3, 4, 0)
                s.strike()
                for (let n = 0; n < 2000 && s.phase !== 'pursuit'; n++) s.step(1 / 60, 0, 0)
                if (s.phase !== 'pursuit') throw Error('chase fixture failed')
                at(13, 43, Math.PI)
                Object.assign(s.officer, { x: 0, z: -27.7 })
                s.replan = 0
              }
            }
            setup()
            const times = [],
              tasks = [],
              calls = [],
              tris = []
            let start = 0,
              prev = 0
            const stop = (warmup + seconds) * 1000
            window.prepareFrame = (t) => {
              if (!start) start = t
              const time = (t - start) * 0.001
              s.camera = heading + Math.sin(time * 0.47) * 0.42
              // Keep the optional interior view stationary for the full sample.
              if (scene === 'coach') s.train.clock = 18
              if (scene === 'chase' && s.phase !== 'pursuit') {
                s.reset()
                setup()
              }
            }
            window.measureFrame = (t, ms) => {
              if (t - start >= warmup * 1000 && prev !== 0) {
                times.push(t - prev)
                tasks.push(ms)
                calls.push(r.info.render.calls)
                tris.push(r.info.render.triangles)
              }
              prev = t
              if (t - start < stop) return
              window.prepareFrame = window.measureFrame = null
              function q(list, p = 0.5) {
                list.sort((a, b) => a - b)
                return +list[Math.ceil(p * list.length) - 1].toFixed(2)
              }
              resolve({
                size: [r.domElement.width, r.domElement.height],
                n: times.length,
                med: q(times),
                p95: q(times, 0.95),
                slow: times.filter((x) => x > 50).length,
                cpu: q(tasks),
                cpu95: q(tasks, 0.95),
                calls: q(calls),
                triangles: q(tris),
              })
            }
          }),
        { scene, heading: headings[scene], warmup, seconds },
      )
      assert.equal(errors.length, 0)
      console.log(JSON.stringify({ scene, repeat, ...result }))
    }
} finally {
  await browser.close()
}
