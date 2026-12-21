// Exercise the two longer routes from the title with real movement inputs.
// Each segment ends at the next checkpoint. No teleport or state injection.
import assert from 'node:assert/strict'
import { playtest } from './play-session.mjs'

const routes = {
  garden: ['s:7 d:50 s:2', 's:23 d:3 s:13', 's:15 a:46 w:8 a:19', 'd:13 w:52'],
  under: ['s:7 sa:15 s:9', 'd:4 s:7 a:20 s:4 d:8', 'd:24 w:4 d:13', 'd:42 w:14', 'w:8 a:26 s:5'],
}
const expected = {
  garden: [/噴水の庭/, /空中遊歩道/, /改札外　南東改札口/, /改札外　東改札口/],
  under: [/改札外　南改札口/, /1F　南西口/, /1F　西宮北口南踏切/, /1F　南東口/, /改札外　東改札口/],
}
await playtest(
  'long-races',
  async ({ p, tick, tap, move, shot, start, resize }) => {
    await resize(684, 388)
    const finishes = {}
    for (const [name, route] of Object.entries(routes)) {
      if (name === 'under') {
        await tap('#freeze')
        await tap('#restart')
        await tick()
      }
      await tap('#note-open')
      await tap('[data-section=races]')
      await tap('[data-course=' + name + ']')
      await tap('[data-run]')
      await tick()
      if (name === 'garden') await move('s:6 sd:18 s:3 d:20 w:5')
      assert.match(await p.innerText('#near-action'), /レース/)
      await tap('#near-action')
      await tick(20)
      for (const [i, keys] of route.entries()) {
        await move(keys)
        const label = await p.innerText('#note-active'),
          news = await p.innerText('#news')
        const place = await p.innerText('#place')
        console.log(name, i + 1, place, i < route.length - 1 ? label : news)
        await shot(name + '-' + (i + 1))
        assert.match(place, expected[name][i])
        if (i < route.length - 1) {
          assert(label.includes(i + 2 + '/' + route.length))
        } else {
          assert.match(news, /完走.*銀.*初完走.*¥600/)
          finishes[name] = news.match(/\d+\.\d+ 秒/)[0]
        }
      }
    }
    await start()
    assert.equal(await p.innerText('#note-balance'), '¥1,850')
    await tap('#note-open')
    await tap('[data-section=races]')
    for (const [name, t] of Object.entries(finishes)) {
      assert.equal(await p.innerText('[data-course=' + name + '] em'), '銀 ' + t)
    }
    await shot('records')
  },
  { touch: !!process.env.PLAY_TOUCH, seed: true },
)
