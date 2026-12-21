// The long play-through is separate from the quick smoke tests. Simulated
// 150 ms frames, public controls throughout, with no changes to game state.
import assert from 'node:assert/strict'
import { playtest } from './play-session.mjs'
import { jobs } from './station-jobs.ts'
import { amount } from './station-save.ts'
const walks = {
  bookmark: ['', 'd:8 w:10 d:3'],
  bouquet: ['s:7 sa:9 s:11 d:6', 'a:8 s:7 a:67 s:2'],
  reading: ['s:7 sa:15 a:2', 'w:16 a:26', 'd:27 w:18 d:7 w:35 d:88 s:9'],
  bakery: ['s:7 sa:9 s:21 a:20 s:3 a:14 s:3', 'w:3 d:48 w:4 d:10', 'd:38'],
  taxi: [
    'a:8 w:16 d:3 w:37 a:11 w:7 a:26 w:10 a:8',
    'd:8 s:10 d:26 s:7 d:16 s:11 d:19 s:2 d:20 w:7 a:8 w:6 a:13 w:8 a:16 w:7',
    'a:5 w:3',
  ],
  train: ['w:4 d:33 w:3 a:21 s:1 a:9 w:5 d:7', 'w:1 d:28 s:2 a:19 w:40 a:4'],
  festival: [
    'a:8 w:16 d:3 w:36 d:90 s:2',
    'w:2 a:80 s:8 d:7 s:51 d:3 s:15 d:18 s:2 d:50 s:2',
    'w:2 a:50 w:2 a:18 w:15 a:15 sa:15 s:16 a:64 s:2',
    'w:2 d:64 w:14 wd:15 w:8',
  ],
}
const touch = !!process.env.PLAY_TOUCH
await playtest(
  'errands',
  async ({ p, tap, tick, move, shot, start, resize }) => {
    await resize(684, 388)
    let balance = 650
    for (const [index, job] of jobs.entries()) {
      if (index) {
        await tap('#freeze')
        await tap('#restart')
        await tick()
      }
      await tap('#note-open')
      await tap('[data-section=jobs]')
      await tap('[data-job=' + job.id + ']')
      assert(await p.isEnabled('[data-accept]'))
      await tap('[data-accept]')
      await tick()
      for (const [i, step] of job.groups.flat().entries()) {
        const keys = walks[job.id][i]
        if (job.id === 'train' && i === 1) {
          await tick(41)
          assert.match(await p.innerText('#place'), /神戸三宮/)
          assert(!(await p.isVisible('#near-action')))
        }
        if (keys) await move(keys)
        console.log(job.id, i, await p.innerText('#place'), await p.textContent('#near-action'))
        assert(await p.isVisible('#near-action'))
        assert((await p.innerText('#near-action')).includes(step.action))
        if (step.coach) {
          assert.match(await p.innerText('#place'), /車内/)
          assert(await p.isVisible('#train-info'))
          const noOverlap = () =>
            p.evaluate(() => {
              const a = document.getElementById('near-action').getBoundingClientRect()
              const b = document.getElementById('train-info').getBoundingClientRect()
              return a.bottom <= b.top || a.top >= b.bottom
            })
          assert(await noOverlap())
          await shot('luggage')
        }
        if (touch) await tap('#near-action')
        else await p.keyboard.press('e')
        await tick()
      }
      await shot(job.id)
      assert.match(await p.innerText('#news'), /依頼達成/)
      balance += job.reward + (job.seconds ? 150 : 0)
      assert.equal(await p.innerText('#note-balance'), amount(balance))
      console.log(job.title, amount(balance))
    }
    await start()
    assert.equal(await p.innerText('#note-balance'), amount(balance))
    await tap('#note-open')
    assert.equal(await p.locator('[data-job] em').filter({ hasText: '達成' }).count(), jobs.length)
    await shot('completed')
  },
  { touch, seed: true },
)
