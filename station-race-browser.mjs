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
        if (touch) await tap('#dash')
        else await p.keyboard.down('Shift')
        await move('a:37')
        if (!touch) await p.keyboard.up('Shift')
      } else await move('a:64')
      await shot(repeat ? 'gold' : 'silver')
      console.log(await p.textContent('#news'))
      assert.match(await p.innerText('#news'), repeat ? /完走.*金.*更新/ : /完走.*銀/)
      assert.equal(await p.innerText('#note-balance'), repeat ? '¥1,370' : '¥1,250')
      if (!repeat) await start()
    }
  },
  { touch },
)
