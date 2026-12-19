import assert from 'node:assert/strict'
import { FrameBudget } from './station-performance.ts'
import { clear, walkCell, pt, Station, links, zone, dist } from './station.ts'
for (const target of [30, 60]) {
  for (const hz of [60, 90, 120]) {
    const budget = new FrameBudget()
    budget.target = target
    let n = 0
    for (let frame = 0; frame < 10 * hz; frame++) if (budget.shouldDraw((frame * 1000) / hz)) n++
    assert.equal(n, target * 10, target + ' Hz cap on ' + hz)
  }
  const b = new FrameBudget()
  b.target = target
  const feed = (n, dt) => {
    while (n--) b.sample(dt)
  }
  feed(10, 56)
  assert.equal(b.quality, 1, 'short spike')
  feed(300, 56)
  assert.equal(b.quality, 0.6)
  feed(100, 1000 / target)
  assert.equal(b.quality, 0.6, 'slow recovery')
  feed(target * 80, 1000 / target)
  assert.equal(b.quality, 1)
}
let count = 0
for (let z = -154; z <= 60; z += 0.5)
  for (let x = -45; x <= 50; x += 0.5) {
    const p = pt(x, z)
    assert.equal(walkCell(p), clear(p), 'grid mismatch at ' + x + ',' + z)
    count++
  }
console.log('Frame pacing, adaptive resolution and ' + count + ' navigation cells verified')
// Enter from the centre and both handrails, with different substep sizes.
let journeys = 0
for (const l of links.filter((l) => !l.lift))
  for (const down of l.moving ? [l.kind === 'down'] : [true, false]) {
    for (const offset of [-0.97, 0, 0.97])
      for (const fps of [60, 120]) {
        const game = new Station()
        game.passengers = []
        const p = game.player
        Object.assign(p, down ? l.entry : l.exit)
        p.z += offset * (l.top.d / 2 - 0.38)
        assert.ok(clear(p))
        let entered = false
        for (let i = 0; i < fps * 10; i++) {
          game.step(1 / fps, 0, (down ? -1 : 1) * l.dir)
          entered ||= !!p.stair
          if (entered && !p.stair) break
        }
        assert.ok(entered && !p.stair && clear(p), l.code)
        assert.equal(zone(p), down ? l.line : 0)
        journeys++
      }
  }
console.log(journeys + ' stair/escalator approaches passed')
const game = new Station()
Object.assign(game.player, pt(3, 4))
game.strike()
for (let i = 0; i < 1800 && game.phase !== 'pursuit'; i++) game.step(1 / 60, 0, 0)
assert.equal(game.phase, 'pursuit')
Object.assign(game.player, pt(13, 43))
Object.assign(game.officer, pt(0, -27.7))
let steps = 0
const before = game.routeCount
while (steps++ < 180 && game.phase === 'pursuit') game.step(1 / 60, 0, 0)
assert.ok(game.routeCount - before < 4, 'unnecessary replans')
const officer = pt(game.officer.x, game.officer.z)
Object.assign(game.player, pt(0, 6.25))
for (let i = 0; i < 30; i++) game.step(1 / 60, 0, 0)
assert.ok(game.routeCount > before + 1 && dist(officer, game.officer) > 0.5)
console.log('Pursuit holds a valid route and responds to a moving target')
