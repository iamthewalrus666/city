import assert from 'node:assert/strict'
import { Station, spawn, pt, clear, lower, floorOffset, flights } from './station.ts'
import { Ledger, validPhoto } from './station-save.ts'
import { visible, aim, frame, scenes, printReward } from './station-scenes.ts'
import { Directions } from './station-routes.ts'
import { timetable, car } from './station-train.ts'
import { Market } from './station-market.ts'
import { Race } from './station-race.ts'
import { stop } from './station-jobs.ts'
import { supply } from './station-stock.ts'

const sim = new Station()
sim.train.clock = timetable.open + 1
let raw = ''
const store = {
  getItem: () => raw,
  setItem: (_, v) => {
    raw = v
  },
}
const ledger = new Ledger(store)
assert.equal(scenes.length, 8)
assert.equal(new Set(scenes.map((s) => s.id)).size, 8)
// The pixel tests use the real WebGL image in station-photo-browser.mjs.
// Here the payload is only used to exercise storage limits and replacement.
const jpeg = 'data:image/jpeg;base64,/9j/' + 'a'.repeat(96)
for (const s of scenes) {
  const p = s.point
  assert(clear(p), s.title)
  assert(new Directions(p).from(spawn))
  assert(visible(p, s))
  Object.assign(sim.player, p)
  for (const zoom of [1, 1.5, 2])
    for (const aspect of [320 / 568, 390 / 844, 4 / 3, 16 / 9, 844 / 390]) {
      const view = { ...aim(p, s), aspect, zoom }
      assert.equal(frame(sim, s, view), '', s.title)
      assert(frame(sim, s, { ...view, yaw: view.yaw + Math.PI }))
      assert(frame(sim, s, { ...view, tilt: view.tilt - 0.45 }))
    }
  const view = { ...aim(p, s), aspect: 1, zoom: 1 }
  sim.player.z += lower(p) ? floorOffset : -floorOffset
  assert(frame(sim, s, view))
  sim.player.z = p.z
  sim.player.x += 30
  assert(frame(sim, s, view))
  assert.equal(ledger.print(s, jpeg), printReward)
  assert.equal(new Ledger(store).data.photos[s.id], jpeg)
  assert.equal(ledger.print(s, jpeg + 'abcd'), 0)
  assert.equal(new Ledger(store).data.photos[s.id], jpeg + 'abcd')
}
assert.equal(ledger.data.money, 650 + scenes.length * printReward)
const bell = scenes[0],
  train = scenes.at(-1)
assert(!visible(pt(-26.3, -129.3), scenes[6]), 'taxi sign behind the tree canopy')
const from = (p) => ({ ...aim(p, bell), aspect: 1.5, zoom: 1 })
const blocked = pt(-8, -7)
assert(clear(blocked))
Object.assign(sim.player, blocked)
assert.match(frame(sim, bell, from(blocked)), /物陰/)
Object.assign(sim.player, spawn)
sim.player.stair = flights[0]
assert(frame(sim, bell, from(spawn)))
sim.player.stair = undefined
const market = new Market(ledger, new Race(ledger))
const pin = supply('shop16')
Object.assign(sim.player, stop(pin.id))
assert(market.buy(sim, pin) && market.use(sim, pin))
Object.assign(sim.player, spawn)
const wide = from(spawn)
wide.tilt += 0.19
assert(frame(sim, bell, wide))
assert.equal(frame(sim, bell, wide, ledger.factor('photo')), '')
wide.zoom = 2
assert(frame(sim, bell, wide, ledger.factor('photo')))
Object.assign(sim.player, train.point)
const atTrain = { ...aim(train.point, train), aspect: 1.9, zoom: 1.5 }
for (const sec of [
  1,
  timetable.stop,
  timetable.unlock,
  timetable.lock,
  timetable.depart,
  timetable.cycle - 3,
]) {
  sim.train.clock = sec
  assert(frame(sim, train, atTrain))
}
sim.train.clock = timetable.open + 1
assert.equal(frame(sim, train, atTrain), '')
Object.assign(sim.player, pt(car.doorX, car.z))
assert(frame(sim, train, atTrain))
for (const bad of [
  null,
  'data:image/svg+xml,<svg/>',
  'https://example.invalid/',
  jpeg + '"><script>',
  jpeg + 'z'.repeat(280000),
]) {
  assert(!validPhoto(bad))
  assert.equal(ledger.print(train, bad), undefined)
}
raw = JSON.stringify({ version: 1, photos: { extra: jpeg, clock: 'broken', bell: jpeg } })
assert.deepEqual(new Ledger(store).data.photos, { bell: jpeg })
const quota = new Ledger({
  getItem: () => null,
  setItem: () => {
    throw Error('quota')
  },
})
assert.equal(quota.print(train, jpeg), printReward)
assert(!quota.local)
assert.equal(quota.print(train, jpeg), 0)
assert.equal(quota.data.money, 650 + printReward)
console.log(
  '8 subjects × 3 zoom factors × 5 aspect ratios, line of sight, train timing, framing equipment, retakes and quota fallback passed',
)
