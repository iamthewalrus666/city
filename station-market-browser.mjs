import assert from 'node:assert/strict'
import { playtest } from './play-session.mjs'
const touch = !!process.env.PLAY_TOUCH
await playtest(
  'market',
  async ({ p, tick, tap, move, shot, start, resize }) => {
    const open = () => (touch ? tap('#note-open') : p.keyboard.press('n'))
    const interact = () => (touch ? tap('#near-action') : p.keyboard.press('e'))
    const close = async () => {
      await tap('#note-exit')
      await tick()
    }
    await open()
    await tap('[data-section=shops]')
    assert.equal(await p.locator('[data-item]').count(), 20)
    assert.equal(await p.locator('[data-buy]').count(), 0)
    await tap('[data-item=shop13]')
    await tap('[data-to-shop]')
    await tick()
    assert.match(await p.innerText('#route-title'), /アドレス/)
    await move('s:3 d:12')
    await shot('counter')
    assert(await p.isVisible('#near-action'))
    await interact()
    assert.match(await p.innerText('.note-detail'), /若葉/)
    await shot('pin')
    await tap('[data-buy]')
    assert.match(await p.innerText('#note-money'), /¥210/)
    assert.equal(await p.locator('[data-buy]').count(), 0)
    await tap('[data-use]')
    assert.match(await p.innerText('[data-use]'), /外す/)
    await shot('equipped')
    await close()
    if (touch) await tap('#dash')
    else await p.keyboard.down('Shift')
    await move('w:20')
    if (!touch) await p.keyboard.up('Shift')
    await shot('sprint')
    await interact()
    assert.match(await p.innerText('.note-detail'), /わらび/)
    await tap('[data-buy]')
    assert.match(await p.innerText('#note-money'), /¥80/)
    assert(await p.isDisabled('[data-buy]'))
    await shot('snack')
    await tap('[data-use]')
    assert.match(await p.innerText('.stock-status'), /スタミナ回復.*9[56]/)
    await shot('recovered')
    await close()
    await start()
    assert.equal(await p.innerText('#note-balance'), '¥80')
    await open()
    await tap('[data-section=shops]')
    await tap('[data-bag]')
    assert.equal(await p.locator('[data-item]').count(), 1)
    assert.match(await p.innerText('.note-detail'), /若葉/)
    assert.match(await p.innerText('[data-use]'), /外す/)
    await tap('[data-use]')
    assert.match(await p.innerText('[data-use]'), /装備/)
    await close()
    await shot('start-plain')
    await open()
    await tap('[data-use]')
    await close()
    await shot('start-pin')
    await open()
    await tap('[data-bag]')
    for (const [w, h] of [
      [320, 568],
      [390, 844],
      [568, 320],
      [844, 390],
      [1180, 820],
      [820, 1180],
    ]) {
      await resize(w, h)
      await shot('layout' + w)
      const fit = await p.evaluate(() =>
        ['#note-sections', '.note-list', '.note-detail', '.note-buttons'].every((s) => {
          const el = document.querySelector(s),
            r = el.getBoundingClientRect()
          return (
            el.scrollWidth <= el.clientWidth + 1 &&
            r.x >= 0 &&
            r.right <= innerWidth &&
            r.y >= 0 &&
            r.bottom <= innerHeight
          )
        }),
      )
      assert(fit, 'layout ' + w)
    }
  },
  { touch },
)
