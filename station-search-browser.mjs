import assert from 'node:assert/strict'
import { playtest } from './play-session.mjs'
const touch = !!process.env.PLAY_TOUCH
await playtest(
  'search',
  async ({ p, tick, tap, move, shot, start, resize }) => {
    const attack = async (k = 'j') =>
      touch ? tap(k === 'k' ? '#kick' : '#punch') : p.keyboard.press(k)
    const report = () => p.innerText('#report')
    const wait = async (label) => {
      for (let i = 0; i < 50; i++) {
        const ok = await p.evaluate((label) => {
          const r = document.getElementById('report')
          for (let i = 0; i < 5; i++) {
            if (!r.hidden && r.textContent === label) return true
            window.frame((window.t += 150))
          }
          return false
        }, label)
        if (ok) return
      }
      throw Error('Expected ' + label + ', got ' + (await report()))
    }
    const begin = async () => {
      await move('d:5 w:3')
      await attack()
      await tick()
      assert.equal(await report(), '駅員が接近中')
      assert.equal(await p.innerText('#stars'), '★☆☆')
    }
    await tap('#note-open')
    await tap('[data-section=search]')
    await shot('help')
    assert.equal(await p.locator('[data-section]').count(), 5)
    await tap('[data-resume]')
    await begin()
    await move('a:15')
    await wait('警察官が追跡中')
    await shot('pursuit')
    if (touch) await tap('#dash')
    else await p.keyboard.down('Shift')
    await move('w:5 a:11')
    if (!touch) await p.keyboard.up('Shift')
    await tick()
    await shot('corner')
    assert(await p.isVisible('#near-action'))
    assert.match(await p.innerText('#near-action'), /隠れる/)
    if (touch) await tap('#near-action')
    else await p.keyboard.press('e')
    await tick(5)
    assert.match(await report(), /身を隠している/)
    await shot('hide')
    const time = await p.innerText('#search-state')
    await tap('#wanted')
    assert(await p.isVisible('#station-notes'))
    await tick(12)
    await tap('[data-resume]')
    assert.equal(await p.innerText('#search-state'), time)
    await tick(36)
    await shot('escape')
    assert(!(await p.isVisible('#wanted')))
    assert.match(await p.innerText('#news'), /逃げ切った/)
    assert.equal(await p.innerText('#note-balance'), '¥650')
    console.log('Escaped in place, uncharged, with paused search timer')
    await tap('#freeze')
    await tap('#restart')
    await tick()
    await begin()
    await wait('警察に通報中')
    await attack('j')
    await tick()
    await shot('staff')
    assert.match(await p.innerText('#news'), /駅員がひるんだ/)
    assert.equal(await p.innerText('#stars'), '★★☆')
    await wait('確保寸前！')
    await attack('k')
    await tick(2)
    await shot('police')
    assert.match(await p.innerText('#news'), /警察官がひるんだ/)
    assert.equal(await p.innerText('#stars'), '★★★')
    await wait('確保')
    await shot('caught')
    assert.match(await p.innerText('#search-state'), /360/)
    assert.equal(await p.innerText('#note-balance'), '¥290')
    await tick(21)
    assert.equal(await p.innerText('#note-balance'), '¥290')
    assert(!(await p.isVisible('#wanted')))
    assert.match(await p.innerText('#place'), /カリヨン/)
    await start()
    assert.equal(await p.innerText('#note-balance'), '¥290')
    console.log('Station staff punch, officer kick, one ¥360 charge, reset and reload passed')
  },
  { touch, seed: true },
)
