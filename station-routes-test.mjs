import assert from 'node:assert/strict'
import { Station, pt, spawn, clear, dist, lower, links, zone, nearLink } from './station.ts'
import { places, Directions, Guide } from './station-routes.ts'

const get = (id) => places.find((p) => p.id === id)
const passed = (j) => j.points.filter((p) => p.passage).map((p) => p.passage.code)
const sim = new Station()
sim.passengers = []
const dt = 1 / 60
function follow(from, trip) {
  sim.reset()
  sim.passengers = []
  Object.assign(sim.player, pt(from.x, from.z))
  const p = sim.player
  let passages = 0
  for (const point of trip.points) {
    let count = 0
    while (dist(p, point) > 0.06 && count++ < 1800) {
      const length = Math.max(4.3 * dt, dist(p, point))
      sim.step(dt, (p.z - point.z) / length, (point.x - p.x) / length)
      assert.ok(
        !p.stair,
        'unexpected stair ' + p.stair?.code + ' heading for ' + JSON.stringify([point.x, point.z]),
      )
    }
    assert.ok(dist(p, point) < 0.1, 'blocked at ' + JSON.stringify([p.x, p.z, point.x, point.z]))
    const link = point.passage
    if (!link) continue
    passages++
    if (link.lift) {
      assert.equal(nearLink(p), link)
      assert.ok(sim.transfer())
      sim.camera = 0
    } else {
      const up = lower(p)
      for (let i = 0; i < 260 && (p.stair || lower(p) === up); i++)
        sim.step(dt, 0, link.dir * (up ? 1 : -1))
      assert.equal(lower(p), !up, link.code)
      assert.equal(zone(p), up ? 0 : link.line)
    }
  }
  assert.equal(passages, passed(trip).length)
}
let n = 0
for (const liftFirst of [false, true]) {
  for (const t of places) {
    const routes = new Directions(t, liftFirst)
    for (const start of [spawn, ...places]) {
      const trip = routes.from(start)
      assert.ok(trip, t.id + ' unreachable from ' + start.id)
      assert.ok(dist(trip.points.at(-1), t) < 0.1)
      for (let k = 0; k < trip.points.length - 1; k++) {
        const a = trip.points[k],
          b = trip.points[k + 1]
        if (a.passage) {
          assert.notEqual(lower(a), lower(b))
          assert.notEqual(a.passage.kind, lower(a) ? 'down' : 'up')
          if (liftFirst && links.some((l) => l.lift && l.line === a.passage.line))
            assert.ok(a.passage.lift)
        } else {
          assert.equal(lower(a), lower(b))
          const steps = Math.ceil(dist(a, b) * 12)
          for (let j = 0; j < steps; j++) {
            const point = pt(a.x + ((b.x - a.x) * j) / steps, a.z + ((b.z - a.z) * j) / steps)
            assert.ok(
              clear(point),
              'wall on ' +
                start.id +
                ' to ' +
                t.id +
                ': ' +
                JSON.stringify([a.x, a.z, b.x, b.z, point]),
            )
          }
        }
      }
      n++
    }
    follow(spawn, routes.from(spawn))
    follow(t, new Directions(get('clock'), liftFirst).from(t))
  }
}
console.log(n + ' cross-floor itineraries and ' + places.length * 4 + ' simulated walks passed')
for (const [a, b, codes] of [
  ['clock', '7', ['N']],
  ['arr7', 'clock', ['I']],
  ['south', 'sw', ['J']],
  ['foyer', 'east', ['S']],
  ['sw', 'foyer', []],
]) {
  const d = new Directions(get(b))
  const trip = d.from(get(a))
  assert.deepEqual(passed(trip), codes)
  follow(get(a), trip)
  if (a === 'sw') assert.equal(sim.crossings, 0)
}
const guide = new Guide()
sim.reset()
guide.select(get('7'), sim)
assert.equal(guide.target.id, '7')
Object.assign(sim.player, get('foyer'))
guide.update(sim)
assert.equal(passed(guide.journey)[0], 'S')
Object.assign(sim.player, get('7'))
guide.update(sim)
assert.equal(guide.target, undefined)
assert.equal(new Directions({ ...get('7'), x: 0, z: 0 }).from(spawn), undefined)
console.log('Rerouting, arrival, no false arrival at a blocked goal, I/N/J/S and the crossing passed')
