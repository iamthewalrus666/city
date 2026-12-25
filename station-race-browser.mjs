import assert from 'node:assert/strict'
import { playtest } from './play-session.mjs'
const touch = !!process.env.PLAY_TOUCH
await playtest(
  'race',
  async ({ p, tap, tick, move, shot, start }) => {
    for (const repeat of [false, true]) {
      await tap('#note-open')
      await tap('[data-section=races]')
      await shot(repeat ? 'best' : 'courses')
      if (repeat) assert.match(await p.innerText('.note-detail'), /銀.*秒/)
      await tap('[data-run]')
      await tick()
      assert.match(await p.innerText('#near-action'), /レース/)
      await tap('#near-action')
      await tick(6)
      assert.match(await p.innerText('#race-count'), /3/)
      if (!repeat) await shot('count')
      await tap('#plan')
      await tick(8)
      await tap('#route-return')
      assert.match(await p.innerText('#race-count'), /3/)
      await tick(14)
      await move('s:7 sa:15 s:16')
      assert.match(await p.innerText('#note-active'), /2\/2/)
      if (!repeat) await shot('split')
      if (repeat) {
        await move('a:3')
        await shot('ghost')
        await move('a:27', true)
      } else await move('a:64')
      await shot(repeat ? 'gold' : 'silver')
      console.log(await p.textContent('#news'))
      assert.match(await p.innerText('#news'), repeat ? /完走.*金.*更新/ : /完走.*銀/)
      // First finish pays a fixed medal prize; the record bonus scales
      // with the improvement, so assert its range, not an exact total
      // that depends on frame timing.
      const balance = Number((await p.innerText('#note-balance')).replace(/[¥,]/g, ''))
      if (repeat) assert(balance > 1250 && balance <= 1370, `balance ${balance}`)
      else assert.equal(balance, 1250)
      if (!repeat) await start()
    }
  },
  { touch },
)
