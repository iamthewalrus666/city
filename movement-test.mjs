import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 667, height: 375 },
  })
  await page.addInitScript(() => {
    window.requestAnimationFrame = (f) => (window.nextFrame = f)
  })
  await page.route('http://astra.test/', (r) =>
    r.fulfill({ contentType: 'text/html', body: readFileSync('AstraCity.html') }),
  )
  for (const classic of [true, false]) {
    const pad = classic ? '#stick' : '#pad'
    await page.context().setOffline(true)
    await page.goto(classic ? 'http://astra.test/#classic' : 'http://astra.test/')
    await page.reload()
    await page.tap(classic ? '#start' : '#play', { force: true })
    console.log(classic ? 'Port' : 'Station')
    const c = await page.context().newCDPSession(page)
    const touch = (type, ...touchPoints) => c.send('Input.dispatchTouchEvent', { type, touchPoints })
    const run = () =>
      page.evaluate(() => {
        window.clock ??= performance.now()
        window.nextFrame((window.clock += 100))
        return window.pos
      })
    // Capture the player coordinates used to centre the minimap after each real simulation update.
    await page.evaluate((classic) => {
      window.dragCount = 0
      document
        .querySelector(classic ? '#stick' : '#pad')
        .addEventListener('touchmove', () => window.dragCount++)
      const ctx = document.querySelector(classic ? '#map' : '#plan').getContext('2d')
      const translate = ctx.translate.bind(ctx)
      let centered = false
      ctx.translate = (x, z) => {
        if (centered) window.pos = { x: -x, z: -z }
        centered = x === ctx.canvas.width / 2 && z === ctx.canvas.height / 2
        translate(x, z)
      }
    }, classic)
    let prev = await run()
    for (const [width, height] of [
      [667, 375],
      [390, 844],
      [1180, 820],
      [820, 1180],
    ]) {
      await page.setViewportSize({ width, height })
      await page.waitForTimeout(150)
      const r = await page.locator(pad).boundingBox()
      const start = { x: r.x + r.width / 2, y: r.y + r.height * 0.66, id: 1 }
      await touch('touchStart', start)
      const moves = []
      // Hold the lower half of the thumb pad, then drag a small circle without lifting.
      for (let i = 0; i < 12; i++) {
        const angle = (i * Math.PI) / 6,
          dx = Math.sin(angle),
          dz = -Math.cos(angle)
        const before = await page.evaluate(() => window.dragCount)
        await touch('touchMove', {
          id: 1,
          x: start.x + dx * r.width * 0.14,
          y: start.y + dz * r.width * 0.14,
        })
        await page.waitForFunction((n) => window.dragCount > n, before, { polling: 15, timeout: 2500 })
        const knob = await page.locator(pad + ' i').boundingBox()
        const kx = knob.x + knob.width / 2 - (r.x + r.width / 2)
        const ky = knob.y + knob.height / 2 - (r.y + r.height / 2)
        assert.ok(
          Math.hypot(kx, ky) > 0.125 * r.width &&
            Math.abs(kx * dz - ky * dx) < 2 &&
            kx * dx + ky * dz > 0,
          'Wrong knob vector ' + [kx, ky, dx, dz],
        )
        const pos = await run()
        const x = pos.x - prev.x,
          z = pos.z - prev.z
        moves.push([Math.round((Math.atan2(x, -z) * 180) / Math.PI), Math.hypot(x, z)])
        prev = pos
      }
      await touch('touchEnd')
      console.log(width, 'movement angles (°)', moves.map((v) => v[0]).join(', '))
      moves.forEach(([angle, dist], i) => {
        assert(
          dist > 0.15 && Math.cos(((angle - i * 30) * Math.PI) / 180) > 0.995,
          'wrong direction at ' + i * 30 + ' degrees',
        )
      })
      assert.deepEqual(await run(), prev)
      const center = { x: r.x + r.width / 2, y: r.y + r.height / 2, id: 1 }
      const view = { x: width * 0.62, y: height * 0.42, id: 2 }
      await touch('touchStart', center)
      await touch('touchStart', center, view)
      for (let i = 0; i < 8; i++) {
        const angle = (i * Math.PI) / 4,
          dx = Math.sin(angle),
          dy = -Math.cos(angle)
        const before = await page.evaluate(() => window.dragCount)
        await touch(
          'touchMove',
          { x: center.x + dx * r.width * 0.62, y: center.y + dy * r.height * 0.62, id: 1 },
          { ...view, x: view.x + Math.sin((i * Math.PI) / 7) * 28 },
        )
        await page.waitForFunction((n) => window.dragCount > n, before, { polling: 15, timeout: 2500 })
        const k = await page.locator(pad + ' i').boundingBox()
        assert(Math.abs((k.x + k.width / 2 - center.x) / r.width - 0.31 * dx) < 0.02)
        assert(Math.abs((k.y + k.height / 2 - center.y) / r.height - 0.31 * dy) < 0.02)
      }
      await touch('touchCancel')
      const reset = await page.locator(pad + ' i').boundingBox()
      assert(Math.hypot(reset.x + reset.width / 2 - center.x, reset.y + reset.height / 2 - center.y) < 1)
    }
    await c.detach()
  }
} finally {
  await browser.close()
}
