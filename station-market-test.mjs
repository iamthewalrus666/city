import assert from 'node:assert/strict'
import { Station, pt, clear, lower, floorOffset } from './station.ts'
import { Race, courses } from './station-race.ts'
import { Ledger } from './station-save.ts'
import { stock, supply, bagLimit } from './station-stock.ts'
import { Market } from './station-market.ts'
import { stop, JobBoard, jobs } from './station-jobs.ts'
import { figure } from './station-people.ts'

const sim = new Station()
let raw = ''
const store = {
  getItem: () => raw,
  setItem: (_, v) => {
    raw = v
  },
}
const ledger = new Ledger(store)
const race = new Race(ledger),
  m = new Market(ledger, race)
const go = (g) => Object.assign(sim.player, stop(g.id))
const item = (n) => supply('shop' + n)
assert.equal(stock.length, 20)
assert.equal(new Set(stock.map((g) => g.id)).size, 20)
ledger.credit(15000)
for (const g of stock) {
  const p = stop(g.id),
    start = ledger.data.money
  go(g)
  assert.equal(m.nearby(sim), g)
  sim.player.z += lower(p) ? floorOffset : -floorOffset
  assert(!m.buy(sim, g), 'other floor')
  go(g)
  sim.phase = 'pursuit'
  assert(!m.buy(sim, g), 'active incident')
  sim.phase = 'calm'
  assert(m.buy(sim, g), g.title)
  assert.equal(m.qty(g), 1)
  assert.equal(ledger.data.money, start - g.price)
  assert.deepEqual(ledger.data, new Ledger(store).data)
  if (g.effect === 'food') {
    sim.stamina = 100
    assert(!m.use(sim, g))
    sim.stamina = 0
    sim.exhausted = true
    assert(m.use(sim, g))
    assert.equal(sim.stamina, g.power)
    assert.equal(sim.exhausted, g.power < 28)
    assert(!m.use(sim, g))
  } else {
    assert(!m.buy(sim, g))
    assert(m.use(sim, g))
    assert.equal(ledger.pin, g)
    assert.equal(sim.pinColor, g.color)
    assert.equal(new Ledger(store).pin, g)
    assert.equal(ledger.factor(g.effect), 1 + g.power / 100)
    for (const k of ['work', 'photo', 'rest']) if (k !== g.effect) assert.equal(ledger.factor(k), 1)
  }
  assert.deepEqual(ledger.data, new Ledger(store).data)
}
Object.assign(sim.player, pt(-27.6994, -6.5264))
assert(clear(sim.player))
assert(!m.buy(sim, item(1)), 'wall or stair barrier')
assert(!m.buy(sim, { ...item(1), price: -100 }))
go(item(4))
for (let i = 0; i < bagLimit; i++) assert(m.buy(sim, item(4)))
go(item(10))
assert(!m.buy(sim, item(10)))
assert.equal(m.load, 5)
assert(m.use(sim, item(13)))
assert.equal(m.recovery, 1.35)
sim.stamina = 10
sim.exhausted = true
for (let i = 0; i < 60; i++) sim.step(1 / 60, 0, 0, false, m.recovery)
assert(!sim.exhausted)
assert(Math.abs(sim.stamina - 30.25) < 1e-5)
for (const hero of ['girl', 'boy']) {
  const f = figure(hero, 0)
  f.pose(sim, 0)
  const pin = f.pieces.find((p) => p.c.getHex() === item(13).color)
  assert(pin?.p.parent.visible)
  assert(m.use(sim, item(13)))
  f.pose(sim, 1)
  assert(!pin.p.parent.visible)
  assert(m.use(sim, item(13)))
}
Object.assign(sim.player, courses[0].path[0])
assert(race.queue(courses[0], sim))
assert(race.countdown(sim))
assert.equal(m.recovery, 1)
sim.stamina = 10
assert(!m.use(sim, item(4)) && !m.use(sim, item(13)))
race.cancel()
assert(m.use(sim, item(4)))
assert.equal(m.load, 4)
assert(m.use(sim, item(9)))
const jobsBoard = new JobBoard(ledger),
  j = jobs[0]
assert.equal(jobsBoard.price(j), 288)
assert(jobsBoard.accept(j, sim))
const cash = ledger.data.money
for (const t of j.groups.flat()) {
  Object.assign(sim.player, t.target)
  assert(jobsBoard.interact(sim))
}
assert.equal(ledger.data.money - cash, 288)
assert.equal(ledger.pin, item(9))
ledger.credit(-999999)
go(item(4))
assert(!m.buy(sim, item(4)) && ledger.data.money === 0)
assert.deepEqual(ledger.data, new Ledger(store).data)
raw = JSON.stringify({
  version: 1,
  bag: { shop1: 400, shop3: 8, shop13: 300, shop16: 'bad', extra: 2 },
  worn: 'shop1',
})
const fixed = new Ledger(store)
assert.deepEqual(fixed.data.bag, { shop1: 5, shop13: 1 })
assert(!fixed.pin)
const quota = new Ledger({
  getItem: () => null,
  setItem() {
    throw Error('quota')
  },
})
const memory = new Market(quota, new Race(quota))
assert(memory.buy(sim, item(4)) && !quota.local)
assert.equal(quota.data.money, 560)
console.log(
  'All 20 shops, proximity, limits, equipment on both heroes, job and race effects, invalid storage and quota passed',
)
