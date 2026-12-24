// Fixed views for comparing the same pose, lighting and sign contrast across builds.
// Instrument the test copy in memory only. No camera controls are added to the game.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const folder = process.env.SHOTS || 'scratch/views'
const checkHair = process.env.CHECK_HAIR === '1'
mkdirSync(folder, { recursive: true })
const raw = readFileSync(process.env.GAME_HTML || 'AstraCity.html', 'utf8')
const renderer = [...raw.matchAll(/([\w$]+)\.setPixelRatio\(/g)].at(-1)?.[1]
assert(renderer)
const html = raw.replace(
  /;([\w$]+)\.onSound=/,
  ';window.game=$1;window.draw=' + renderer + ';$1.onSound=',
)
assert.notEqual(html, raw)
const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
try {
  for (const hero of ['girl', 'boy']) {
    const page = await browser.newPage({ viewport: { width: 960, height: 640 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.addInitScript(() => (window.requestAnimationFrame = (f) => (window.frame = f)))
    await page.route('http://astra.test/', (r) =>
      r.fulfill({ contentType: 'text/html', body: html }),
    )
    await page.goto('http://astra.test/')
    await page.click('#' + hero, { force: true })
    await page.click('#play', { force: true })
    await page.evaluate((checkHair) => {
      const r = window.draw
      const render = r.render.bind(r)
      r.render = (scene, camera) => {
        const { angle, height, distance, aim, floor, x, z } = window.view
        if (distance) {
          camera.position.set(
            x + Math.sin(angle) * distance,
            height + floor,
            z + Math.cos(angle) * distance,
          )
          camera.lookAt(x, aim + floor, z)
        }
        render(scene, camera)
        if (!checkHair) return
        // Compare the same frame with and without the vertex attributes.
        // Restore it before saving the screenshot. The game never advances.
        const gl = r.getContext()
        const read = () => {
          const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight
          const image = new Uint8Array(w * h * 4)
          gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, image)
          return image
        }
        const first = read()
        const marks = []
        for (const m of scene.children) {
          const tint = m.geometry?.getAttribute('strandTint')
          if (!tint) continue
          for (let j = 0; j < m.count; j++) {
            const side = tint.getW(j)
            if (!side) continue
            marks.push({ tint, j, side })
            tint.setW(j, 0)
          }
          tint.needsUpdate = true
        }
        render(scene, camera)
        const bare = read()
        for (const { tint, j, side } of marks) {
          tint.setW(j, side)
          tint.needsUpdate = true
        }
        render(scene, camera)
        const restored = read()
        let pixels = 0
        for (let i = 0; i < first.length; i += 4) {
          let changed = false
          for (let c = i; c < i + 3; c++) {
            if (first[c] !== restored[c]) throw Error('Strand color not restored')
            if (Math.abs(first[c] - bare[c]) >= 8) changed = true
          }
          if (changed) pixels++
        }
        window.hair = { pixels, strands: marks.length }
      }
      window.game.onSound = () => {}
      window.t = performance.now() + 200
    }, checkHair)
    async function shot(name, options = {}) {
      if (checkHair && !(options.distance < 1)) return
      const info = await page.evaluate((opts) => {
        const {
          x = 0,
          z = 6.25,
          angle = 0,
          time = 2,
          move = 0,
          height = 1.53,
          aim = 1.47,
          distance,
          heading = 0,
          yaw = 0,
          kick = 0,
        } = opts
        const s = window.game
        s.reset()
        if (opts.checkHair) s.passengers = []
        let seed = 1846
        s.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
        s.camera = heading
        Object.assign(s.player, { x, z, yaw })
        s.time = time
        if (s.train) s.train.clock = (time + 11) % 46
        for (let i = 0; i < move; i++) s.step(1 / 60, 1, 0)
        if (kick) {
          s.startKick()
          for (let i = 0; i < kick; i++) s.step(1 / 60, 0, 0)
        }
        window.view = {
          x: s.player.x,
          z: s.player.z + (z < -60 ? 95.7 : 0),
          floor: z < -60 ? -5.36 : 0,
          distance,
          angle,
          height,
          aim,
        }
        if (move)
          document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true }))
        // Fractional 60 Hz timestamps can add a near-zero final step on 4.2
        // and reset the reported running speed on a moving frame.
        window.frame((window.t += 17))
        if (move)
          document.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', bubbles: true }))
        const { calls, triangles } = window.draw.info.render
        return { calls, triangles, speed: s.player.walk, hair: window.hair }
      }, { ...options, checkHair })
      if (options.move) assert(info.speed > 0)
      if (checkHair) {
        assert.equal(info.hair.strands, 20)
        assert(info.hair.pixels > 0, hero + ' ' + name + ' has no visible highlights')
        console.log(hero, name, info.hair.pixels, 'highlight pixels restored')
      }
      await page.screenshot({ path: folder + '/' + hero + '-' + name + '.png' })
      console.log(hero, name, info.calls, info.triangles)
    }
    await shot('clock')
    for (const [view, angle] of [
      ['front', Math.PI],
      ['side', Math.PI / 2],
      ['back', 0],
    ]) {
      await shot(view, { angle, distance: 0.82, time: 3 })
      await shot(view + '-run', { angle, distance: 0.88, move: 13, time: 5 })
    }
    await shot('kick', {
      angle: Math.PI / 2,
      height: 1,
      aim: 0.92,
      distance: 1.75,
      kick: 15,
      time: 7,
    })
    if (hero === 'girl') {
      await shot('platform', { x: 0, z: -93.4, time: 9 })
      await shot('platform-sign', {
        x: -5.4,
        z: -90,
        heading: -Math.PI / 2,
        yaw: -Math.PI / 2,
        time: 10,
      })
      await shot('street', { x: -25, z: -129, heading: Math.PI / 2, yaw: Math.PI / 2, time: 11 })
    }
    if (await page.locator('#train-info').count()) {
      await shot('boarding', { x: 2.078, z: -92.78, time: 6 })
      await shot('coach', { x: 4, z: -96.02, heading: -Math.PI/2, yaw: -Math.PI/2, time: 7 })
      await shot('door-hold', { x: 2.078, z: -94.2, time: 15 })
    }
    await shot('stairs', { x: -8, z: 3.65, heading: Math.PI / 2, move: 65, time: 13 })
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
