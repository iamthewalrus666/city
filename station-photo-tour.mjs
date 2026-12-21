// Play the shipping single file all the way to the eight viewpoints. Only
// frame timing and pedestrian randomness are controlled. No test API in-game.
import assert from 'node:assert/strict'
import { playtest } from './play-session.mjs'
import { scenes } from './station-scenes.ts'
const tour = [
  ['bell', '', 2],
  ['garden', 's:6 sd:18 s:3 d:20 s:2 d:48 w:4', 0],
  ['piano', 's:7 sa:15 s:16 a:61 s:5', 0],
  ['crossing', 's:7 sa:9 s:21 a:20 s:3 d:31 w:4', 1],
  ['clock', 'a:8 w:16 d:3 w:36 d:74 s:2', 2],
  ['books', 'd:11 s:4', -1],
  ['taxi', 'a:8 w:16 d:3 w:37 a:11 w:7 a:22 w:9', 2],
  ['train', 'w:4 d:33 w:3 a:30 s:6', 0],
]
await playtest(
  'tour',
  async ({ p, tap, tick, move, shot, start, resize }) => {
    await resize(754, 436)
    let count = 0
    for (const [id, commands, tilt] of tour) {
      if (id !== 'books' && count) {
        await tap('#freeze')
        await tap('#restart')
        await tick()
      }
      await tap('#note-open')
      await tap('[data-section=photos]')
      await tap('[data-subject=' + id + ']')
      await tap('[data-photo-route]')
      await tick()
      if (commands) await move(commands)
      await tick()
      console.log(id, await p.innerText('#place'), await p.innerText('#news'))
      if (await p.isVisible('#route-stop')) await shot('route-' + id)
      assert(!(await p.isVisible('#route-stop')), 'walk to ' + id)
      await p.keyboard.press('c')
      await tick()
      await tap('#lens-center')
      if (tilt) await move((tilt < 0 ? 'ArrowDown:' : 'ArrowUp:') + Math.abs(tilt))
      else await tick()
      await shot('view-' + id)
      const subject = scenes.find((s) => s.id === id)
      assert.equal(await p.innerText('#lens-title'), subject.title)
      assert(await p.isEnabled('#lens-snap'), id + ' ' + (await p.innerText('#lens-aim')))
      await tap('#lens-snap')
      await tick()
      assert(await p.isVisible('#station-notes'))
      assert.match(await p.innerText('.stock-status'), /初撮影/)
      await tap('[data-magnify]')
      await p.locator('#print-image').evaluate((img) => img.decode())
      await shot(id)
      await tap('#print-close')
      count++
      assert.equal(await p.locator('[data-subject] img').count(), count)
      await tap('#note-exit')
      await tick()
    }
    await start()
    assert.equal(await p.innerText('#note-balance'), '¥2,730')
    await tap('#note-open')
    await tap('[data-section=photos]')
    assert.equal(await p.locator('[data-subject] img').count(), 8)
    await p
      .locator('#note-body img')
      .evaluateAll((images) => Promise.all(images.map((img) => img.decode())))
    await shot('collected')
  },
  { seed: true },
)
