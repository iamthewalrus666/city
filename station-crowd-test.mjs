import assert from 'node:assert/strict'
import { Station, pt, dist, routeTo, clear, walkGrid } from './station.ts'

// A passenger steps into the path after the route was chosen.
const before = walkGrid.free.slice()
for (const role of ['staff', 'police']) {
  const s = new Station()
  Object.assign(s.player, pt(3, 4))
  s.strike()
  const from = pt(0, -12),
    to = pt(0, -6)
  const actor = role === 'staff' ? s.staff : (s.officer = { ...s.staff, role })
  if (role === 'police') {
    s.phase = 'pursuit'
    Object.assign(s.player, to)
  } else Object.assign(s.victim, to)
  Object.assign(actor, from)
  const walker = s.passengers[0]
  walker.wait = 100
  s.route = routeTo(from, to, s.passengers)
  assert.equal(s.route.length, 1)
  const speed = role === 'staff' ? 3.8 : 5.5
  const next = role === 'staff' ? 'reporting' : 'caught'
  let detour = 0,
    slowed = false
  for (let i = 0; i < 5 * 60 && s.phase !== next; i++) {
    if (i === 10) Object.assign(walker, pt(0, -9))
    s.step(1 / 60, 0, 0)
    assert(clear(actor))
    assert(dist(actor, walker) >= 0.55 - 1e-8)
    if (i > 10 && actor.walk > 0 && actor.walk < speed * 0.9 && dist(actor, walker) < 1.6)
      slowed = true
    detour = Math.max(detour, Math.abs(actor.x))
  }
  assert(slowed && detour >= 0.55, role + ' needs to brake and detour')
  assert.equal(s.phase, next)
  assert.equal(routeTo(from, to).length, 1)
  assert.deepEqual(walkGrid.free, before)
}

// Vary all twelve incident origins. Invisible actors still run at the same rate.
const repeats = +(process.env.CROWDS || 2)
let closest = Infinity
for (let k = 0; k < repeats; k++)
  for (let i = 0; i < 12; i++) {
    const sim = new Station()
    let seed = k * 31 + i + 123
    sim.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const n = sim.passengers[i]
    Object.assign(sim.player, pt(n.x - Math.sin(n.yaw) * 1.1, n.z - Math.cos(n.yaw) * 1.1))
    sim.strike()
    for (let j = 0; j < 3000 && sim.phase !== 'caught'; j++) {
      sim.step(1 / 60, 0, 0)
      const r = sim.officer ?? sim.staff
      for (const person of sim.passengers) closest = Math.min(closest, dist(r, person))
      assert(clear(r))
    }
    assert.equal(sim.phase, 'caught', 'stalled at ' + [k, i])
  }
assert(closest >= 0.55 - 1e-6)
console.log(
  'Responders brake, replan and finish ' +
    repeats * 12 +
    ' incidents without clipping through passengers',
)
