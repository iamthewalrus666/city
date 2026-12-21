// Exercise both user entry points without writing to GitHub Pages. Intercept every
// HTTPS request in the Pages test. Only the browser's frame clock is controlled.
import assert from 'node:assert/strict'
import { readFileSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const file = process.env.GAME_HTML || 'AstraCity.html'
const shots = process.env.SHOTS || 'scratch/train'
const version = JSON.parse(readFileSync('package.json', 'utf8')).version
mkdirSync(shots, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROME || '/usr/bin/chromium',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
try {
  for (const touch of [false, true]) {
    const hero = touch ? 'boy' : 'girl'
    const page = await browser.newPage({
      viewport: touch ? { width: 844, height: 390 } : { width: 960, height: 600 },
      isMobile: touch,
      hasTouch: touch,
    })
    page.setDefaultTimeout(60000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 200))
    })
    await page.addInitScript(() => (window.requestAnimationFrame = (fn) => (window.frame = fn)))
    if (touch) {
      const root = 'https://astra-test.github.io/city/'
      await page.route('**/*', (r) => {
        const request = new URL(r.request().url())
        if (request.origin + request.pathname === root)
          return r.fulfill({ contentType: 'text/html', body: readFileSync('index.html') })
        if (request.origin + request.pathname === root + 'AstraCity.html')
          return r.fulfill({ contentType: 'text/html', body: readFileSync(file) })
        // The index may start a speculative request before location.replace.
        if (request.pathname === '/main.ts')
          return r.fulfill({ contentType: 'application/javascript', body: '' })
        return r.fulfill({ status: 204 })
      })
      await page.goto(root + '?test=station#station', { waitUntil: 'commit' })
      await page.waitForURL(root + 'AstraCity.html?test=station&v=' + version + '#station')
    } else {
      // Serve the exact standalone bytes from memory with networking disabled.
      const direct = 'http://astra.test/AstraCity.html'
      await page.route(direct, (r) =>
        r.fulfill({ contentType: 'text/html', body: readFileSync(file) }),
      )
      await page.context().setOffline(true)
      await page.goto(direct)
    }
    await page.evaluate(() => document.fonts.ready)
    const tap = (selector) =>
      touch ? page.tap(selector, { force: true }) : page.click(selector, { force: true })
    const read = (id) => page.locator('#' + id).textContent()
    const shot = (name) => page.screenshot({ path: shots + '/' + hero + '-' + name + '.png' })
    const tick = async (n = 1) => {
      while (n > 0) {
        await page.evaluate(
          (count) => {
            window.t ??= performance.now() + 200
            while (count--) window.frame((window.t += 150))
          },
          Math.min(4, n),
        )
        n -= 4
      }
    }
    const client = touch && (await page.context().newCDPSession(page))
    async function move(key, n) {
      if (touch) {
        const [dx, dy] = { w: [0, -1], a: [-1, 0], s: [0, 1], d: [1, 0] }[key]
        const r = await page.locator('#pad').boundingBox()
        const x = r.x + r.width * (0.5 + dx * 0.4),
          y = r.y + r.height * (0.5 + dy * 0.4)
        await client.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x, y }],
        })
        await tick(n)
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      } else {
        await page.keyboard.down(key)
        await tick(n)
        await page.keyboard.up(key)
      }
    }
    async function checkPanel() {
      const result = await page.evaluate(() => {
        const box = (id) => document.getElementById(id).getBoundingClientRect()
        const on = box('train-info')
        const check = [
          'pad',
          'note-open',
          'note-active',
          'near-action',
          'dash',
          'photo-start',
          'plan',
          'where',
          'freeze',
          'kick',
          'punch',
          'turn',
          'news',
          'route-banner',
          'controlsPC',
        ]
        const problems = check.filter((id) => {
          const r = box(id)
          return (
            r.width > 0 &&
            r.height > 0 &&
            r.left < on.right &&
            r.right > on.left &&
            r.top < on.bottom &&
            r.bottom > on.top
          )
        })
        if (
          !on.width ||
          on.left < 0 ||
          on.top < 0 ||
          on.right > innerWidth + 1 ||
          on.bottom > innerHeight + 1
        )
          problems.push('outside viewport')
        return problems
      })
      assert.deepEqual(
        result,
        [],
        'Train panel overlap at ' + JSON.stringify(page.viewportSize()) + ' ' + result,
      )
    }
    assert((await page.textContent('.edition')).includes(version))
    await tap('#' + hero)
    await tap('#station-help')
    assert.match(await read('directions'), /発車前に自動でホームへ/)
    await tap('#continue')
    await tap('#play')
    await tick()
    assert.match(await read('place'), /カリヨン/)
    await tap('#plan')
    await tap('#plan-floor')
    await tap('[data-destination="2"]')
    assert.match(await read('route-summary'), /2号線.*神戸三宮.*\n階段 P/)
    await shot('route')
    await tap('#route-return')

    // Clock -> P stairs -> walk around the stairwell -> the lit entrance.
    await move('w', 4)
    await move('d', 18)
    assert.match(await read('place'), /階段 P/)
    await move('d', 15)
    assert.match(await read('place'), /1F/)
    await move('w', 3)
    await move('a', 21)
    await move('s', 1)
    await move('a', 9)
    await shot('entrance')
    assert(!(await page.isVisible('#route-banner')))
    assert.match(await read('news'), /2号線.*到着/)
    assert.equal(await page.getAttribute('#train-info', 'data-mode'), 'open')
    await checkPanel()
    await move('w', 4)
    await shot('aboard')
    assert.match(await read('place'), /車内見学/)
    assert.match(await read('train-advice'), /自動でホームへ/)
    assert.match(await read('train-time'), /^[1-4]秒$/)
    if (touch) {
      await move('s', 4)
      assert.match(await read('place'), /1F/)
      await move('w', 2)
      await tick(22)
      assert.match(await read('place'), /乗降口/)
      assert.match(await read('train-state'), /開けて待っています/)
      for (const [width, height] of [
        [844, 390],
        [390, 844],
        [1180, 820],
        [820, 1180],
        [320, 568],
        [568, 320],
      ]) {
        await page.setViewportSize({ width, height })
        await page.waitForTimeout(120)
        await tick()
        await shot('hold-' + width)
        await checkPanel()
        assert.match(await read('train-state'), /開けて待っています/)
      }
      await move('s', 3)
      assert.match(await read('train-state'), /閉まります/)
      await move('w', 16)
      assert.match(await read('place'), /1F/)
      assert.equal(await page.getAttribute('#train-info', 'data-mode'), 'wait')
      await shot('depart')
    } else {
      await move('d', 4)
      await move('ArrowRight', 5)
      await shot('aisle')
      await tap('#plan')
      await tap('[data-destination="clock"]')
      assert.match(await read('route-summary'), /乗降口からホームへ/)
      await tick(4)
      await tap('#route-return')
      await tick(16)
      assert.match(await read('train-state'), /ホームへ移動中/)
      await shot('return')
      await tick(14)
      await shot('platform')
      assert.match(await read('place'), /1F/)
      assert.match(await read('news'), /発車前にホームへ戻りました/)
      assert.equal(await page.getAttribute('#train-info', 'data-mode'), 'wait')
      await checkPanel()
    }
    await tap('#freeze')
    await tap('#restart')
    await tick()
    assert.match(await read('place'), /カリヨン/)
    assert(!(await page.isVisible('#train-info')))
    assert.deepEqual(errors, [])
    console.log(
      touch
        ? 'Pages redirect, touch boarding, exit, door hold and 6 layouts passed'
        : 'Standalone bundle, keyboard boarding, aisle, onboard route and automatic return passed',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
