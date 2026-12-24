import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
const shots = process.env.SHOTS || 'scratch/guide'
mkdirSync(shots, { recursive: true })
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
  page.setDefaultTimeout(30000)
  await page.addInitScript(() => (window.requestAnimationFrame = (f) => (window.frame = f)))
  await page.route('http://astra.test/', (r) =>
    r.fulfill({
      contentType: 'text/html',
      body: readFileSync(process.env.GAME_HTML || 'AstraCity.html'),
    }),
  )
  await page.context().setOffline(true)
  await page.goto('http://astra.test/')
  const tap = (id) => page.tap('#' + id, { force: true })
  const tick = async (n = 1) => {
    for (let i = 0; i < n; i += 4)
      await page.evaluate(
        (k) => {
          window.t ??= performance.now()
          while (k--) window.frame((window.t += 100))
        },
        Math.min(4, n - i),
      )
  }
  const shoot = (name) => page.screenshot({ path: shots + '/nav-' + name + '.png' })
  await tap('play')
  await tick()
  for (const [width, height] of [
    [844, 390],
    [390, 844],
    [1180, 820],
    [820, 1180],
    [568, 320],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(180)
    await tick()
    await tap('plan')
    const visible = await page.evaluate(() => {
      const box = (id) => document.getElementById(id).getBoundingClientRect()
      const a = box('plan'),
        b = box('route-panel')
      return (
        [a, b, box('route-return'), box('plan-floor')].every(
          (r) =>
            r.width > 0 &&
            r.height > 0 &&
            r.left >= -1 &&
            r.top >= -1 &&
            r.right <= innerWidth + 1 &&
            r.bottom <= innerHeight + 1,
        ) &&
        (a.right <= b.left + 1 || a.bottom <= b.top + 1) &&
        box('route-places').height > 55
      )
    })
    assert.ok(visible, 'Panel out of bounds or overlapping at ' + width)
    await tap('plan-floor')
    const r = await page.locator('#plan').boundingBox()
    await page.touchscreen.tap(
      r.x + r.width * (0.5 - 2 / 118),
      r.y + r.height * (0.5 + (-134 + 111) / 118),
    )
    assert.match(await page.innerText('#route-summary'), /7号線.*宝塚/)
    assert.match(await page.innerText('#route-summary'), /階段 N/)
    const checkRouteLayout = () =>
      page.evaluate(() => {
        const bounds = (id) => document.getElementById(id).getBoundingClientRect()
        const summary = bounds('route-summary'),
          list = bounds('route-places'),
          selected = document.querySelector('#route-places [aria-pressed=true]').getBoundingClientRect()
        return (
          list.bottom <= summary.top &&
          summary.bottom <= bounds('route-return').top &&
          selected.bottom <= list.bottom + 1 &&
          selected.top >= list.top - 1 &&
          Array.from(document.querySelectorAll('#route-places b')).every(
            (el) => el.scrollHeight <= el.clientHeight + 1,
          ) &&
          Array.from(document.querySelectorAll('#route-places [data-destination="2"] span')).every(
            (el) => {
              const text = el.getBoundingClientRect()
              const item = el.parentElement.getBoundingClientRect()
              return text.top >= item.top && text.bottom <= item.bottom && text.right <= item.right
            },
          )
        )
      })
    assert.ok(await checkRouteLayout(), 'Unusable route panel at ' + width)
    await shoot('pick' + width)
    await tap('route-lift')
    assert.match(await page.innerText('#route-summary'), /エレベーター 3/)
    await tap('plan-floor')
    await shoot('lift' + width)
    await tap('route-lift')
    await tap('route-return')
    await tick()
    await shoot('follow' + width)
    assert.ok(await page.isVisible('#route-stop'))
    assert.match(await page.innerText('#place'), /カリヨン/)
    await tap('route-stop')
    await tick()
    assert.ok(!(await page.isVisible('#route-banner')))
    await tap('plan')
    await page.locator('[data-destination="sw"]').tap({ force: true })
    assert.match(await page.innerText('#route-summary'), /南改札/)
    assert.ok(await checkRouteLayout(), 'Scrolled destination obscured at ' + width)
    await tap('route-clear')
    await tap('route-return')
    await tap('freeze')
    const menuFits = await page.evaluate(() => {
      const dialog = document.querySelector('#station-dialog')
      const box = dialog.getBoundingClientRect()
      return (
        dialog.scrollHeight <= dialog.clientHeight + 1 &&
        ['directions', 'quality-settings', 'restart', 'select', 'continue'].every((id) => {
          const r = document.getElementById(id).getBoundingClientRect()
          return r.width > 0 && r.height > 0 && r.left >= box.left && r.right <= box.right &&
            r.top >= box.top && r.bottom <= box.bottom
        })
      )
    })
    await shoot('pause' + width)
    assert.ok(menuFits, 'Pause menu clipped at ' + width)
    await tap('continue')
    console.log(width, height, 'map pin, lift preference, route cancellation, menu OK')
  }
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForTimeout(200)
  await tap('freeze')
  await shoot('settings')
  await page.selectOption('#frame-target', '30', { force: true })
  await tap('show-meter')
  await tap('continue')
  await tick(12)
  assert.match(await page.innerText('#frame-meter'), /FPS/)
  await shoot('stats')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
