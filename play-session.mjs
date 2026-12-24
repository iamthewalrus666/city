// Run the distributed bytes offline. The browser's frame clock is controlled
// so a given sequence of real keyboard/touch events can be repeated on CI.
import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export async function playtest(
  name,
  fn,
  {
    touch = false,
    engine = process.env.WEBKIT && !touch ? 'webkit' : 'chromium',
    boy = touch,
    seed = false,
  } = {},
) {
  const browser =
    engine === 'webkit'
      ? await webkit.launch({ executablePath: process.env.WEBKIT })
      : await chromium.launch({
          ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
          args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
        })
  const path =
    (process.env.SHOTS || 'scratch/runs') + '/' + name + '-' + engine + (touch ? '-touch' : '')
  mkdirSync(path, { recursive: true })
  const p = await browser.newPage({
    viewport: touch ? { width: 844, height: 390 } : { width: 850, height: 490 },
    hasTouch: touch,
    isMobile: touch,
  })
  p.setDefaultTimeout(45000)
  const errors = [],
    unexpected = []
  p.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  const source = process.env.GAME_HTML || 'AstraCity.html'
  const file = readFileSync(source)
  const fromDisk = process.env.PLAY_FILE === '1'
  const entry = fromDisk ? pathToFileURL(source).href : 'http://astra.test/AstraCity.html'
  await p.route('**/*', (r) => {
    if (fromDisk && r.request().url() === entry) return r.continue()
    if (r.request().url() === entry) return r.fulfill({ contentType: 'text/html', body: file })
    unexpected.push(r.request().url().slice(0, 90))
    return r.abort()
  })
  await p.context().setOffline(true)
  await p.addInitScript(() => (window.requestAnimationFrame = (fn) => (window.frame = fn)))
  if (seed) await p.addInitScript(() => (Math.random = () => 0.5))
  const shot = (id) => p.screenshot({ path: path + '/' + id + '.png' })
  const tap = (sel) => (touch ? p.tap(sel, { force: true }) : p.click(sel, { force: true }))
  const tick = async (n = 1, d = 150) => {
    for (; n > 0; n -= 4)
      await p.evaluate(
        ([k, ms]) => {
          window.t ??= performance.now() + 260
          while (k-- > 0) window.frame((window.t += ms))
        },
        [Math.min(n, 4), d],
      )
  }
  const input = touch && engine === 'chromium' ? await p.context().newCDPSession(p) : null
  const move = async (str, sprint = false) => {
    const reach = sprint ? 0.425 : 0.27
    if (sprint && !input) await p.keyboard.down('Shift')
    for (const cmd of str.split(' ')) {
      const [keys, steps] = cmd.split(':')
      const combo = keys.length > 3 ? [keys] : [...keys]
      if (input && /^[awsd]+$/.test(keys)) {
        const r = await p.locator('#pad').boundingBox()
        const b = (k) => Number(keys.includes(k))
        const u = (b('d') - b('a')) / Math.sqrt(combo.length)
        const v = (b('s') - b('w')) / Math.sqrt(combo.length)
        await input.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [
            { x: r.x + r.width * (0.5 + reach * u), y: r.y + r.height * (0.5 + reach * v) },
          ],
        })
        await tick(+steps)
        await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      } else {
        for (const k of combo) await p.keyboard.down(k)
        await tick(+steps)
        for (const k of combo) await p.keyboard.up(k)
      }
    }
    if (sprint && !input) await p.keyboard.up('Shift')
  }
  const resize = async (width, height) => {
    await p.setViewportSize({ width, height })
    // A mobile rotation can finish after setViewportSize resolves. Wait for
    // the game's real resize handler and backing buffer before drawing.
    await p.waitForFunction(
      ([w, h]) => {
        const canvas = document.querySelector('body > canvas')
        return (
          innerWidth === w &&
          innerHeight === h &&
          canvas &&
          Math.abs(canvas.width / canvas.height - w / h) < 0.015
        )
      },
      [width, height],
      { polling: 40 },
    )
    await tick()
  }
  const start = async () => {
    await p.goto(entry)
    assert.equal(p.url(), entry)
    await p.evaluate(() => document.fonts.ready)
    if (boy) await tap('#boy')
    await tap('#play')
    await tick()
    assert.match(await p.innerText('#place'), /カリヨン/)
  }
  try {
    await start()
    await fn({ p, shot, tap, tick, move, resize, start, input, touch, engine })
    assert.deepEqual(errors, [])
    assert.deepEqual(unexpected, [])
    console.log(name, engine, touch ? 'touch' : 'keys', 'passed')
  } catch (e) {
    await shot('failure').catch(() => {})
    throw e
  } finally {
    await browser.close()
  }
}
