import { webkit } from 'playwright'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const browser = await webkit.launch({ executablePath: process.env.WEBKIT })
try {
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 1180, height: 820 },
    deviceScaleFactor: 2,
  })
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  await page.route('http://astra.test/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: readFileSync(process.env.GAME_HTML || 'AstraCity.html'),
    }),
  )
  await page.addInitScript(() => (window.requestAnimationFrame = (f) => (window.nextFrame = f)))
  await page.context().setOffline(true)
  await page.goto('http://astra.test/')
  await page.tap('#play', { force: true, timeout: 5000 })
  await page.waitForSelector('#pad', { timeout: 5000 })
  await page.evaluate(() => window.nextFrame(performance.now() + 17))
  assert.match(await page.innerText('#place'), /カリヨン/)
  for (const [width, height] of [
    [1180, 820],
    [820, 1180],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(200)
    const rect = await page.locator('#pad').boundingBox()
    assert(rect && Math.abs(rect.width - rect.height) < 1)
    // Use a WebKit tap for each sector; measure the visible knob during touchstart.
    await page.evaluate(() => {
      window.vectors = []
      window.vector = () => {
        const r = document.querySelector('#pad').getBoundingClientRect()
        const k = document.querySelector('#pad i').getBoundingClientRect()
        return [
          (k.x + k.width / 2 - r.x - r.width / 2) / r.width,
          (k.y + k.height / 2 - r.y - r.height / 2) / r.height,
        ]
      }
      document.getElementById('pad').ontouchstart = () => window.vectors.push(window.vector())
    })
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      await page.touchscreen.tap(
        rect.x + rect.width * (0.5 + Math.sin(a) * 0.39),
        rect.y + rect.height * (0.5 - Math.cos(a) * 0.39),
      )
    }
    const taps = await page.evaluate(() => window.vectors)
    assert.equal(taps.length, 8)
    const verify = (list) =>
      list.forEach(([x, y], i) => {
        const a = (i * 2 * Math.PI) / list.length
        assert.ok(
          Math.hypot(x - 0.31 * Math.sin(a), y + 0.31 * Math.cos(a)) < 0.029,
          'Wrong knob offset ' + [i, x, y],
        )
      })
    verify(taps)
    // Playwright WebKit has no continuous touch API. Feed the contact lists into the DOM handlers.
    const result = await page.evaluate(() => {
      const pad = document.querySelector('#pad'),
        r = pad.getBoundingClientRect()
      const contact = (dx, dy, id) => ({
        identifier: id,
        clientX: r.x + r.width * (0.6 + dx),
        clientY: r.y + r.height * (0.63 + dy),
      })
      const emit = (type, ...changes) => {
        const e = new Event(type, { bubbles: true, cancelable: true })
        Object.defineProperty(e, 'changedTouches', { value: changes })
        pad.dispatchEvent(e)
      }
      emit('touchstart', contact(0, 0, 89))
      const circle = []
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12
        emit('touchmove', contact(2, 3, 90), contact(0.47 * Math.sin(a), -0.47 * Math.cos(a), 89))
        emit('touchend', contact(2, 3, 90))
        circle.push(window.vector())
      }
      emit('touchcancel', contact(0, 0, 89))
      const home = window.vector()
      emit('touchstart', contact(0, 0.4, 91))
      const dragging = window.vector()
      window.dispatchEvent(new Event('resize'))
      return { circle, home, dragging, resized: window.vector() }
    })
    verify(result.circle)
    assert(Math.hypot(...result.home) < 0.01)
    assert(result.dragging[1] > 0.25 && Math.hypot(...result.resized) < 0.01)
    console.log(
      width,
      height,
      'WebKit: 8 directional taps, 24 simulated drag angles, second contact and cancellation OK',
    )
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
