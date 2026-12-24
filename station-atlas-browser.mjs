// Real, offline bundle. Fixed frame timing, no game internals or teleporting.
// WEBKIT is optional. A stock Chromium instance is enough.
import { chromium, webkit } from 'playwright'
import { readFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const shots = process.env.SHOTS || 'scratch/atlas'
mkdirSync(shots, { recursive: true })
const wk = !!process.env.WEBKIT
const b = wk
  ? await webkit.launch({ executablePath: process.env.WEBKIT })
  : await chromium.launch({
      ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
      args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
    })
try {
  const p = await b.newPage({ viewport: { width: 800, height: 460 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(90000)
  await p.addInitScript(() => (window.requestAnimationFrame = (f) => (window.frame = f)))
  const root = 'http://astra.test/AstraCity.html'
  await p.route('**/*', (r) =>
    r.request().url() === root
      ? r.fulfill({
          body: readFileSync(process.env.GAME_HTML || 'AstraCity.html'),
          contentType: 'text/html',
        })
      : r.abort(),
  )
  await p.context().setOffline(true)
  await p.goto(root)
  const click = (id) => p.click('#' + id, { force: true })
  const shot = (name) => p.screenshot({ path: shots + '/' + name + '.png' })
  const tick = async (n = 1) => {
    while (n > 0) {
      await p.evaluate(
        (frames) => {
          window.t ??= performance.now() + 250
          while (frames--) window.frame((window.t += 150))
        },
        Math.min(5, n),
      )
      n -= 5
    }
  }
  const move = async (str) => {
    for (const cmd of str.split(' ')) {
      const [s, n] = cmd.split(':')
      const keys = s.startsWith('Arrow') ? [s] : [...s]
      for (const k of keys) await p.keyboard.down(k)
      await tick(Number(n))
      for (const k of keys) await p.keyboard.up(k)
    }
  }
  await click('play')
  await tick()
  assert.match(await p.innerText('#place'), /カリヨン/)
  await p.keyboard.press('m')
  const assertContained = async () => {
    const bounds = await p.evaluate(() => {
      const box = (id) => document.getElementById(id).getBoundingClientRect()
      const panel = box('route-panel')
      return ['route-kind', 'route-query', 'route-places', 'route-summary', 'route-return'].filter(
        (id) => {
          const a = box(id)
          return (
            a.left < panel.left ||
            a.right > panel.right ||
            a.bottom > panel.bottom ||
            a.top < panel.top
          )
        },
      )
    })
    assert.deepEqual(bounds, [])
  }
  await assertContained()
  await shot('overview')
  await p.selectOption('#route-kind', 'shop', { force: true })
  assert.equal(await p.innerText('#route-count'), '20')
  await p.fill('#route-query', 'ろーそん', { force: true })
  assert.equal(await p.innerText('#route-count'), '3')
  await p.fill('#route-query', 'no-match', { force: true })
  assert.equal(await p.innerText('#route-count'), '0')
  await p.fill('#route-query', 'フレッズ', { force: true })
  await p.keyboard.press('Enter')
  assert.match(await p.innerText('#route-summary'), /フレッズ/)
  assert.match(await p.innerText('#plan-floor'), /2F/)
  await click('map-in')
  await click('map-in')
  await assertContained()
  await shot('shop')
  const r = await p.locator('#plan').boundingBox()
  const point = [r.x + r.width * 0.47, r.y + r.height * 0.5]
  await p.mouse.move(...point)
  await p.mouse.down()
  await p.mouse.move(point[0] + 80, point[1] + 55, { steps: 7 })
  await p.mouse.up()
  assert.match(await p.innerText('#route-summary'), /フレッズ/)
  await shot('dragged')
  await click('map-locate')
  assert.match(await p.innerText('#plan-floor'), /1F/)
  await click('map-reset')
  assert(await p.isDisabled('#map-out'))
  await click('route-clear')
  await click('route-return')
  console.log('20 shops, kana search, floor switching, zoom, panning, locate and reset passed')
  if (!process.env.ATLAS_UI_ONLY) {
    await p.setViewportSize({ width: 680, height: 382 })
    await p.waitForTimeout(170)
    const destination = async (id) => {
      await click('plan')
      const s = p.locator('[data-destination="' + id + '"]')
      await s.click({ force: true })
      await click('route-return')
      await tick()
      assert(await p.isVisible('#route-stop'))
    }
    const arrival = async (name, re, angle) => {
      const where = await p.innerText('#place')
      console.log(name, where, await p.innerText('#news'))
      assert.match(where, re)
      assert(!(await p.isVisible('#route-stop')))
      if (angle) await move(angle)
      await shot(name)
    }
    const restart = async () => {
      await click('freeze')
      await click('restart')
      await tick()
    }
    await destination('gardens')
    await move('s:6 sd:18 s:3 d:20 s:2 d:50 s:2')
    await arrival('fountain', /噴水の庭/, 'ArrowRight:6')
    await move('ArrowLeft:6')
    await destination('walk')
    await move('s:23 d:3 s:13')
    await arrival('promenade', /空中遊歩道/)
    await move('s:15 a:46 w:48')
    assert.match(await p.innerText('#place'), /東改札口/)
    await shot('loop')
    await restart()
    await destination('arts')
    await move('s:7 sa:15 s:16 a:64 s:2')
    await arrival('music', /音楽広場/, 'ArrowLeft:4')
    // Reproducible walker choices on the narrow approach to the north gate.
    await p.evaluate(() => (Math.random = () => 0.5))
    await restart()
    await destination('acta')
    await move('a:8 w:16 d:3 w:36 d:90 s:2')
    await arrival('arcade', /時計回廊/, 'ArrowRight:6')
    await restart()
    await destination('taxi')
    await move('a:8 w:16 d:3 w:37 a:11 w:7 a:26 w:10 a:8')
    await arrival('taxi', /1F.*甲風園/)
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
