import { chromium } from 'playwright'
import { mkdirSync, readFileSync } from 'node:fs'
const shots = process.env.SHOTS || 'scratch/incidents'
mkdirSync(shots, { recursive: true })
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
  args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
})
try {
  for (const mobile of [false, true]) {
    const page = await browser.newPage({
      viewport: mobile ? { width: 844, height: 390 } : { width: 1120, height: 660 },
      hasTouch: mobile,
      isMobile: mobile,
    })
    // Software WebGL can take more than 30s to drain a long sequence of frames.
    page.setDefaultTimeout(90000)
    const errors = []
    page.on('pageerror', (e) => {
      console.error(e.message)
      errors.push(e.message)
    })
    page.on('console', (m) => {
      if (m.type() === 'error') {
        errors.push(m.text().slice(0, 250))
        console.error(m.text().slice(0, 250))
      }
    })
    await page.addInitScript(() => {
      window.requestAnimationFrame = (f) => (window.nextFrame = f)
    })
    await page.route('http://astra.test/', (r) =>
      r.fulfill({
        contentType: 'text/html',
        body: readFileSync(process.env.GAME_HTML || 'AstraCity.html'),
      }),
    )
    await page.context().setOffline(true)
    await page.goto('http://astra.test/')
    await page.evaluate(() => document.fonts.ready)
    const tap = (id) =>
      mobile ? page.tap('#' + id, { force: true }) : page.click('#' + id, { force: true })
    const shot = (id) =>
      page.screenshot({ path: shots + '/st-' + (mobile ? 'm' : 'p') + id + '.png' })
    const run = async (frames) => {
      for (let remaining = frames; remaining > 0; remaining -= 5) {
        await page.evaluate(
          (n) => {
            window.t ??= performance.now()
            while (n--) window.nextFrame((window.t += 150))
          },
          Math.min(5, remaining),
        )
      }
    }
    await shot('cover')
    await tap('station-help')
    assert.ok(await page.isVisible('#station-dialog'))
    await tap('continue')
    if (mobile) {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.waitForTimeout(200)
      await shot('vertical')
      await page.setViewportSize({ width: 844, height: 390 })
      await page.waitForTimeout(200)
      await tap('boy')
      assert.equal(await page.getAttribute('#boy', 'aria-pressed'), 'true')
    }
    await tap('play')
    await run(1)
    await shot('spawn')
    assert.match(await page.innerText('#place'), /カリヨン/)
    await tap('plan')
    await shot('map')
    assert.match(await page.innerText('#plan-floor'), /1F/)
    await tap('plan-floor')
    assert.match(await page.innerText('#plan-floor'), /2F/)
    await shot('otherfloor')
    await tap('route-return')
    assert.ok(!(await page.isVisible('#plan-floor')))
    const keys = async (k, n) => {
      await page.keyboard.down(k)
      await run(n)
      await page.keyboard.up(k)
    }
    if (!mobile) {
      await keys('d', 5)
      await keys('w', 3)
      await page.keyboard.press('j')
    } else {
      const client = await page.context().newCDPSession(page)
      const touch = (type, ...touchPoints) =>
        client.send('Input.dispatchTouchEvent', { type, touchPoints })
      const r = await page.locator('#pad').boundingBox()
      const x = r.x + r.width / 2,
        y = r.y + r.height / 2
      await page.evaluate(() => {
        window.dragCount = 0
        document.querySelector('#pad').addEventListener('touchmove', () => window.dragCount++)
      })
      const moved = async (i) =>
        page.waitForFunction((i) => window.dragCount >= i, i, { polling: 15, timeout: 3000 })
      await touch('touchStart', { x: x + 8, y: y + 8 })
      await touch('touchMove', { x: x + 8 + r.width * 0.27, y: y + 8 })
      await moved(1)
      await run(5)
      await touch('touchMove', { x: x + 8, y: y + 8 - r.width * 0.27 })
      await moved(2)
      await run(3)
      await touch('touchEnd')
      await tap('punch')
    }
    await run(1)
    await shot('hit')
    assert.match(await page.innerText('#report'), /駅員が接近中/)
    // Follow the same incident through the on-screen prompts. An entire
    // capture window can elapse if we advance several frames unconditionally.
    const waitForReport = async (label) => {
      for (let i = 0; i < 60; i++) {
        const found = await page.evaluate((text) => {
          const report = document.getElementById('report')
          for (let n = 0; n < 5; n++) {
            window.nextFrame((window.t += 150))
            if (!report.hidden && report.textContent === text) return true
          }
          return false
        }, label)
        if (found) return
      }
      assert.fail('Waiting for ' + label + ', got ' + (await page.innerText('#report')))
    }
    const attack = async (who, leg) => {
      if (mobile) await tap(leg ? 'kick' : 'punch')
      else await page.keyboard.press(leg ? 'k' : 'j')
      await run(leg ? 2 : 1)
      assert.equal(await page.innerText('#news'), who + 'がひるんだ')
      assert(await page.isVisible('#news'))
      await shot(who === '駅員' ? 'staff' : 'officer')
    }
    await waitForReport('警察に通報中')
    await attack('駅員', mobile)
    await waitForReport('確保寸前！')
    await attack('警察官', !mobile)
    assert.equal(await page.innerText('#report'), '警察官が追跡中')
    await waitForReport('確保')
    console.log(
      mobile
        ? 'Touch staff kick and police punch passed'
        : 'Keyboard staff punch and police kick passed',
    )
    await tap('freeze')
    await tap('restart')
    await run(1)
    assert(!(await page.isVisible('#report')))
    await keys('d', 5)
    await keys('w', 3)
    if (mobile) await tap('kick')
    else await page.keyboard.press('k')
    await run(1)
    assert.ok(!(await page.isVisible('#report')))
    await run(1)
    await shot('kick')
    assert.match(await page.innerText('#report'), /駅員が接近中/)
    await tap('freeze')
    await tap('restart')
    await run(1)
    if (!mobile) {
      await keys('a', 8)
      await keys('s', 23)
      assert.match(await page.innerText('#place'), /改札外.*南改札口/)
      await shot('gate')
      await keys('w', 6)
      assert.match(await page.innerText('#place'), /改札内/)
      await tap('freeze')
      await tap('restart')
      await run(1)
      await keys('w', 4)
      await keys('a', 12)
      await page.mouse.move(738, 360)
      await page.mouse.down()
      await page.mouse.move(424, 360)
      await page.mouse.up()
      await run(1)
      assert.ok(!(await page.isVisible('#level')))
      await shot('stairs')
      await keys('w', 10)
      assert.match(await page.innerText('#place'), /階段 F.*神戸三宮/)
      await shot('landing')
      await keys('w', 10)
      assert.match(await page.innerText('#place'), /1F.*神戸三宮/)
      await shot('platform')
      await tap('plan')
      await shot('groundmap')
      await tap('route-return')
      await keys('s', 20)
      await run(1)
      assert.match(await page.innerText('#place'), /改札内/)
    } else {
      // Approach the east stair on the tablet using only the touch pad.
      await page.setViewportSize({ width: 1180, height: 820 })
      await page.waitForTimeout(200)
      const client = await page.context().newCDPSession(page)
      const r = await page.locator('#pad').boundingBox()
      const hold = async (x, y, n) => {
        await client.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [
            { x: r.x + r.width * (0.5 + 0.27 * x), y: r.y + r.height * (0.5 + 0.27 * y) },
          ],
        })
        await page.waitForFunction(
          () => document.getElementById('pad').classList.contains('held'),
          null,
          { polling: 20, timeout: 3000 },
        )
        await run(n)
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      }
      await hold(0, -1, 4)
      await hold(1, 0, 21)
      assert.match(await page.innerText('#place'), /階段 P.*神戸三宮/)
      await tap('turn')
      await run(1)
      await shot('landing')
      await hold(0, -1, 11)
      assert.match(await page.innerText('#place'), /1F.*神戸三宮/)
      await shot('platform')
      await hold(0, 1, 20)
      assert.match(await page.innerText('#place'), /改札内/)
      await tap('freeze')
      await tap('restart')
      for (const [width, height] of [
        [390, 844],
        [820, 1180],
        [1180, 820],
        [667, 375],
      ]) {
        await page.setViewportSize({ width, height })
        await page.waitForTimeout(150)
        await run(1)
        await shot('view' + width)
        for (const id of ['pad', 'punch', 'kick', 'turn', 'plan', 'freeze']) {
          const b = await page.locator('#' + id).boundingBox()
          assert(
            b && b.x >= 0 && b.y >= 0 && b.x + b.width <= width && b.y + b.height <= height,
            id,
          )
          assert.equal(
            await page.evaluate(
              (b) =>
                document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('[id]')
                  ?.id,
              b,
            ),
            id,
          )
        }
      }
    }
    await tap('freeze')
    await tap('select')
    await page.waitForSelector('#station-title', { state: 'visible', timeout: 4000 })
    await tap('classic')
    await page.waitForSelector('#home', { state: 'visible', timeout: 4000 })
    assert.deepEqual(errors, [])
    console.log(
      mobile
        ? 'Touch stair round trip, punch, kick, phone and tablet layouts passed'
        : 'Desktop stairs, punch, kick and south gate round trips passed',
    )
    await page.close()
  }
} finally {
  await browser.close()
}
