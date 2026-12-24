import { chromium } from 'playwright'
import { mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
export async function verify(mobile) {
  const shots = process.env.SHOTS || 'scratch/classic'
  mkdirSync(shots, { recursive: true })
  const browser = await chromium.launch({
    ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({
      viewport: mobile ? { width: 667, height: 375 } : { width: 960, height: 540 },
      hasTouch: mobile,
      isMobile: mobile,
    })
    const errors = []
    page.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    page.on('console', (msg) => {
      if (msg.type() === 'error') console.error(msg.text().slice(0, 200))
    })
    await page.route('http://astra.test/', (r) =>
      r.fulfill({ contentType: 'text/html', body: readFileSync('AstraCity.html') }),
    )
    await page.addInitScript(() => {
      window.requestAnimationFrame = (f) => (window.nextFrame = f)
    })
    await page.context().setOffline(true)
    await page.goto('http://astra.test/#classic')
    const tap = async (sel) => {
      const el = page.locator(sel)
      await el.evaluate((e) => e.scrollIntoView({ block: 'nearest' }))
      const b = await el.boundingBox()
      assert(b, sel)
      const x = b.x + b.width / 2,
        y = b.y + b.height / 2
      if (mobile) await page.touchscreen.tap(x, y)
      else await page.mouse.click(x, y)
    }
    // Software WebGL may still be drawing a batch of frames when the
    // screenshot is requested. Keep the normal input and assertion timeouts.
    const shot = (name) =>
      page.screenshot({
        path: shots + '/astra-' + (mobile ? 'm' : 'p') + '-' + name + '.png',
        timeout: 120000,
      })
    const chooseJob = async (name) => {
      // The dialog's deferred close handler clears held keys and the touch stick.
      await page.evaluate(() => {
        window.jobReady = false
        document.getElementById('menu').addEventListener('close', () => (window.jobReady = true), {
          once: true,
        })
      })
      await tap(`[data-job="${name}"]`)
      await page.waitForFunction(() => window.jobReady, null, { polling: 10 })
    }
    const run = (n) =>
      page.evaluate((n) => {
        window.t ??= performance.now()
        while (n--) window.nextFrame((window.t += 150))
      }, n)
    await page.evaluate(() => document.fonts.ready)
    await shot('title')
    await tap('#help')
    await tap('#back')
    await tap('#start')
    await run(1)
    await shot('start')
    const client = await page.context().newCDPSession(page)
    const touch = (type, ...touchPoints) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints })
    if (mobile) {
      for (const [width, height] of [
        [390, 844],
        [820, 1180],
        [1180, 820],
        [667, 375],
      ]) {
        await page.setViewportSize({ width, height })
        await page.waitForTimeout(200)
        await run(1)
        await shot(String(width))
        for (const id of ['stick', 'jump', 'attack', 'magic', 'pause', 'dodge', 'weapon']) {
          const b = await page.locator('#' + id).boundingBox()
          assert(b && b.x >= 0 && b.y >= 0 && b.x + b.width <= width && b.y + b.height <= height, id)
          assert.equal(
            await page.evaluate(
              (b) =>
                document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('[id]')?.id,
              b,
            ),
            id,
          )
        }
      }
      await tap('#weapon')
      assert.equal(
        await page.evaluate(() =>
          document.querySelector('#stick i').style.transform.includes('translate'),
        ),
        false,
      )
      await run(1)
      assert.equal(await page.innerText('#weapon'), '素手')
      await tap('#weapon')
    } else await page.keyboard.press('q')
    if (!mobile) await page.keyboard.press('q')
    await tap('#pause')
    await shot('menu')
    await tap('#garage')
    await shot('garage')
    await tap('[aria-label="紫"]')
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('astra.v2')).paints[0]), 5)
    await tap('#jobs')
    await chooseJob('delivery')
    await run(1)
    if (mobile) {
      const r = await page.locator('#stick').boundingBox()
      const up = { x: r.x + r.width / 2, y: r.y + 8, id: 1 }
      await touch('touchStart', up)
      await run(5)
      assert.match(await page.innerText('#enter'), /奪う/)
      const b = await page.locator('#enter').boundingBox()
      await touch('touchStart', up, { id: 2, x: b.x + b.width / 2, y: b.y + b.height / 2 })
    } else {
      await page.keyboard.down('w')
      await run(5)
      await page.keyboard.press('f')
    }
    await run(3)
    await shot('steal')
    await run(5)
    await shot('drive')
    assert.match(await page.innerText('#status'), /★/)
    console.log('Theft and pursuit OK')
    if (mobile) await touch('touchEnd')
    else await page.keyboard.up('w')
    await tap('#pause')
    await chooseJob('fight')
    await run(21)
    await shot('fight')
    for (let i = 0; i < 4; i++) {
      if (mobile) await tap('#attack')
      else await page.keyboard.press('j')
      await run(2)
    }
    assert.match(await page.innerText('#quest'), /残り 2 人/)
    await tap('#pause')
    await chooseJob('free')
    await run(1)
    if (mobile) {
      await tap('#magic')
      await run(3)
      await tap('#jump')
      await run(1)
      assert.equal(await page.innerText('#jump'), '解除')
    } else {
      await page.keyboard.press('e')
      await run(3)
      await page.keyboard.press('Space')
      await run(1)
      assert.match(await page.innerText('#hint'), /滑空/)
    }
    await page.reload()
    await tap('#start')
    await run(1)
    await tap('#pause')
    await tap('#garage')
    assert.equal(await page.locator('.painted').getAttribute('aria-label'), '紫')
    assert.deepEqual(errors, [])
    console.log(mobile ? 'Touch' : 'PC', 'combat, glide, garage, reload OK')
  } finally {
    await browser.close()
  }
}
