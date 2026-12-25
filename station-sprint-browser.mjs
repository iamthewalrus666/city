import assert from 'node:assert/strict'
import { playtest } from './play-session.mjs'

// Measure world-space displacement through the minimap drawn by the shipped game.
for (const touch of [true, false]) {
  await playtest(
    'sprint',
    async ({ p, tick, input, shot }) => {
      await p.evaluate(() => {
        const c = document.querySelector('#plan').getContext('2d')
        const translate = c.translate.bind(c)
        let centered = false
        c.translate = (x, z) => {
          if (centered) window.playerX = -x
          centered = x === c.canvas.width / 2 && z === c.canvas.height / 2
          translate(x, z)
        }
      })
      await tick(1, 100)
      let before = await p.evaluate(() => window.playerX)
      async function speed(expected) {
        await tick(1, 100)
        const after = await p.evaluate(() => window.playerX)
        const actual = (after - before) * 10
        console.log(touch ? 'pad' : 'keyboard', actual.toFixed(2), 'm/s')
        // Tolerance covers one virtual frame of event/frame interleave
        // jitter on loaded CI runners; walk (4.3) and sprint (10) stay
        // far apart at this bound.
        assert(Math.abs(actual - expected) < 0.35, [actual, expected].join(' vs '))
        assert.equal(await p.locator('#pad.sprinting').count(), Number(Math.abs(expected) === 10))
        before = after
      }
      if (touch) {
        const r = await p.locator('#pad').boundingBox()
        // CDP may acknowledge a cancellation before the renderer receives it.
        const slide = async (type, x) => {
          await p.evaluate((event) => {
            window.inputReceived = false
            document.addEventListener(
              event,
              () => {
                window.inputReceived = true
              },
              { once: true, capture: true },
            )
          }, type.toLowerCase())
          await input.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: x == null ? [] : [{ x: r.x + (0.5 + x) * r.width, y: r.y + r.height / 2 }],
          })
          await p.waitForFunction(() => window.inputReceived, null, { polling: 20, timeout: 5000 })
        }
        await slide('touchStart', 0)
        await slide('touchMove', 0.27)
        await speed(4.3)
        await slide('touchMove', 0.42)
        await speed(10)
        await shot('full')
        await slide('touchMove', 0.32)
        await speed(10)
        await slide('touchMove', 0.27)
        await speed(4.3)
        await slide('touchEnd')
        await speed(0)
        await slide('touchStart', -0.42)
        await speed(-10)
        await slide('touchCancel')
        await speed(0)
      } else {
        await p.keyboard.down('d')
        await speed(4.3)
        await p.keyboard.down('ShiftLeft')
        await speed(10)
        await p.keyboard.up('ShiftLeft')
        await speed(4.3)
        await p.keyboard.up('d')
        await speed(0)
        await p.keyboard.down('ShiftRight')
        await speed(0)
        await p.keyboard.down('a')
        await speed(-10)
        await p.keyboard.up('a')
        await p.keyboard.up('ShiftRight')
        await speed(0)
      }
    },
    { touch, seed: true },
  )
}
