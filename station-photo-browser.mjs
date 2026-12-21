import assert from 'node:assert/strict'
import { playtest } from './play-session.mjs'
const touch = !!process.env.PLAY_TOUCH
await playtest(
  'photo',
  async ({ p, tick, move, tap, shot, resize, start, input }) => {
    const amount = () => p.innerText('#note-money')
    const open = () => (touch ? tap('#photo-start') : p.keyboard.press('c'))
    const shutter = async () => {
      if (touch) await tap('#lens-snap')
      else await p.keyboard.press('e')
      await tick()
      assert(await p.isVisible('#station-notes'), 'shutter must open the album')
    }
    const picture = () => p.locator('.saved-print img').getAttribute('src')
    async function compose() {
      if (input) {
        const { width: w, height: h } = p.viewportSize()
        const swipe = (type, dy) =>
          input.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: type === 'touchEnd' ? [] : [{ x: w * 0.37, y: h * 0.55 - dy }],
          })
        await swipe('touchStart', 0)
        await swipe('touchMove', 40)
        await swipe('touchMove', 79)
        await swipe('touchEnd', 0)
        await tick()
      } else await move('ArrowUp:2')
    }
    await open()
    await tick()
    assert.match(await p.innerText('#lens-aim'), /上/)
    assert(await p.isDisabled('#lens-snap'))
    assert(!(await p.isVisible('#plan')) && !(await p.isVisible('#note-open')))
    await shot('first')
    await p.keyboard.press('j')
    await p.keyboard.press('e')
    await tick(2)
    assert(await p.isVisible('#lens'))
    await compose()
    await shot('ready')
    assert(await p.isEnabled('#lens-snap'))
    await shutter()
    assert(await p.isVisible('#station-notes'))
    assert.equal(await p.locator('[data-subject]').count(), 8)
    assert.match(await amount(), /¥910/)
    assert.match(await p.innerText('.stock-status'), /初撮影/)
    await shot('album')
    const jpeg = await picture()
    assert(jpeg.startsWith('data:image/jpeg;base64,/9j/'))
    await tap('[data-magnify]')
    await p.locator('#print-image').evaluate((img) => img.decode())
    assert(await p.locator('#print-view').evaluate((d) => d.scrollHeight <= d.clientHeight + 1))
    await shot('large')
    const info = await p.locator('#print-image').evaluate((img) => {
      const c = document.createElement('canvas')
      c.width = img.naturalWidth
      c.height = img.naturalHeight
      const ctx = c.getContext('2d')
      ctx.drawImage(img, 0, 0)
      const pixels = ctx.getImageData(0, 0, c.width, c.height).data
      const levels = new Set()
      for (let i = 0; i < pixels.length; i += 4 * 32) levels.add(pixels[i])
      return [c.width, c.height, levels.size]
    })
    console.log('saved JPEG', info, jpeg.length)
    assert(info[2] > 100)
    await tap('#print-close')
    await start()
    assert.equal(await p.innerText('#note-balance'), '¥910')
    await tap('#note-open')
    await tap('[data-section=photos]')
    assert.equal(await picture(), jpeg)
    await tap('[data-camera]')
    await tick()
    await compose()
    await tap('#lens-zoom')
    await tick()
    await shot('zoom')
    assert(await p.isEnabled('#lens-snap'))
    await shutter()
    assert.notEqual(await picture(), jpeg)
    assert.match(await p.innerText('.stock-status'), /入れ替え/)
    assert.match(await amount(), /¥910/)
    await tap('[data-subject=piano]')
    await tap('[data-photo-route]')
    await tick()
    assert.match(await p.innerText('#route-title'), /ピアノ/)
    await tap('#route-stop')
    await resize(390, 844)
    await open()
    await tick()
    await compose()
    await shot('vertical')
    assert(await p.isEnabled('#lens-snap'))
    await shutter()
    assert.match(await amount(), /¥910/)
    await shot('album-vertical')
    await tap('[data-magnify]')
    await shot('large-vertical')
    assert(await p.locator('#print-view').evaluate((d) => d.scrollHeight <= d.clientHeight + 1))
    await tap('#print-close')
    await tap('#note-exit')
    await tick()
    assert(await p.isVisible('#plan'))
    assert(!(await p.isVisible('#report')))
  },
  { touch },
)
