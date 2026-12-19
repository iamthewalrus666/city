import assert from 'node:assert/strict'
import {
  links,
  zone,
  nearLink,
  lower,
  Station,
  spawn,
  gates,
  along,
  pitch,
  clear,
  dist,
  pt,
  routeTo,
  fromGate,
} from './station.ts'

function world(seed = 82) {
  const sim = new Station()
  sim.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return sim
}
const dt = 1 / 60
function until(sim, phase, limit = 30) {
  for (let i = 0; i < limit * 60; i++) {
    if (sim.phase === phase) return
    sim.step(dt, 0, 0)
  }
  assert.fail(
    'Expected ' +
      phase +
      ' but got ' +
      JSON.stringify({
        phase: sim.phase,
        player: sim.player,
        staff: sim.staff,
        officer: sim.officer,
        victim: sim.victim,
        goal: sim.route[0],
      }),
  )
}
function go(sim, end) {
  const path = routeTo(sim.player, end)
  for (const pos of path) {
    for (let j = 0; j < 1500; j++) {
      const d = dist(pos, sim.player)
      if (d < 0.001) break
      const scale = Math.max(d, 4.3 * dt)
      sim.step(dt, (sim.player.z - pos.z) / scale, (pos.x - sim.player.x) / scale)
      assert.ok(clear(sim.player))
    }
    assert.ok(dist(pos, sim.player) < 0.001, 'Blocked walking to ' + JSON.stringify(pos))
  }
  assert.ok(dist(sim.player, end) < 0.5, 'No path to ' + JSON.stringify(end))
}

for (const g of gates) {
  for (let i = 0; i < g.lanes; i++) {
    const sim = world(),
      lane = (i - (g.lanes - 1) / 2) * pitch
    go(sim, along(g, lane, -2.4))
    assert.equal(sim.crossings, 0)
    for (const direction of [1, -1]) {
      for (let t = 0; t < 66; t++)
        sim.step(dt, g.axis === 'z' ? -g.sign * direction : 0, g.axis === 'x' ? g.sign * direction : 0)
      assert.equal(sim.inside, direction === -1)
      assert.equal(sim.lastGate, g.name)
      assert.ok(direction * fromGate(g, sim.player) > 1.7)
    }
    assert.equal(sim.crossings, 2)
    assert.ok(!clear(along(g, lane + pitch / 2)))
  }
}
console.log('Verified all 15 lanes from the clock, exiting and entering')
for (let i = 0; i < 12; i++) {
  const sim = world(i + 100)
  const n = sim.passengers[i]
  const start = pt(n.x - Math.sin(n.yaw) * 1.1, n.z - Math.cos(n.yaw) * 1.1)
  assert.ok(clear(start))
  Object.assign(sim.player, start)
  sim.strike()
  assert.equal(sim.victim, n)
  assert.ok(sim.staff && !sim.officer)
  assert.equal(sim.phase, 'responding')
  until(sim, 'reporting', 12)
  assert.ok(dist(sim.staff, n) < 1.6 && sim.staff.phone && !sim.officer)
  const startTime = sim.time
  until(sim, 'called', 4)
  assert.ok(sim.time >= startTime + 2.59 && !sim.officer)
  until(sim, 'pursuit', 15)
  assert.ok(sim.time - sim.reportAt >= 10 && sim.time - sim.reportAt < 14 + dt)
  assert.ok(sim.officer)
  until(sim, 'caught')
  until(sim, 'calm', 4)
  assert.equal(dist(sim.player, spawn), 0)
  assert.ok(!sim.staff && !sim.officer && !sim.victim && sim.inside)
}
console.log('All 12 passengers trigger staff, reporting, timed police arrival and reset')
for (const gate of gates) {
  const sim = world()
  Object.assign(sim.player, pt(3, 4))
  sim.strike()
  until(sim, 'pursuit')
  Object.assign(sim.player, along(gate, gate.lanes % 2 ? 0 : -pitch / 2, 2.3))
  sim.inside = false
  assert.ok(clear(sim.player))
  until(sim, 'caught')
}
console.log('Police can follow through all four gates')
{
  const sim = world()
  sim.strike()
  assert.equal(sim.phase, 'calm')
  assert.equal(sim.passengers.length, 12)
  const group = (role) => sim.passengers.filter((p) => p.role === role)
  for (const role of ['walk', 'seat', 'lean']) assert.equal(group(role).length, 4)
  const moving = group('walk'),
    wandered = new Set()
  for (let i = 0; i < 60 * 120; i++) {
    sim.step(dt, 0, 0)
    for (const p of moving) {
      assert.ok(clear(p) && Math.abs(p.x - p.home.x) <= 3.51 && Math.abs(p.z - p.home.z) <= 3.51)
      if (dist(p, p.home) > 1) wandered.add(p)
    }
  }
  assert.equal(wandered.size, 4)
  for (const p of [...group('seat'), ...group('lean')]) assert.ok(dist(p, p.home) === 0 && p.phone)
}
console.log('Passenger counts, activity boundaries and idle phone poses verified')

{
  const sim = world()
  Object.assign(sim.player, pt(3, 4.5))
  for (let i = 0; i < 60; i++) sim.step(dt, 1, 0)
  assert.ok(dist(sim.player, sim.passengers[7]) >= 0.679)
  const lean = sim.passengers[11]
  Object.assign(sim.player, pt(4.6, 6))
  for (let i = 0; i < 60; i++) sim.step(dt, 0, 1)
  assert.ok(dist(sim.player, lean) >= 0.549)
  const walker = sim.passengers[0]
  Object.assign(sim.player, pt(walker.x, walker.z - 1.3))
  walker.goal = pt(walker.x, walker.z - 2)
  walker.wait = 0
  for (let i = 0; i < 60; i++) sim.step(dt, 0, 0)
  assert.ok(walker.walk === 0 && dist(sim.player, walker) > 0.7)
  console.log('Player stops at seated and leaning passengers, walkers give way')
}

for (const link of links) {
  const sim = world()
  assert.ok(clear(link.entry) && clear(link.exit), 'Landing blocked on ' + link.line)
  go(sim, link.entry)
  assert.equal(nearLink(sim.player), link)
  assert.ok(sim.transfer())
  assert.equal(zone(sim.player), link.line)
  assert.equal(nearLink(sim.player), link)
  assert.ok(sim.inside && sim.crossings === 0)
  assert.ok(sim.transfer())
  assert.equal(zone(sim.player), 0)
  assert.ok(dist(sim.player, link.entry) < 0.01)
  Object.assign(sim.player, pt(3, 4))
  sim.strike()
  until(sim, 'called')
  Object.assign(sim.player, link.entry)
  assert.ok(sim.transfer())
  until(sim, 'pursuit')
  for (let frame = 0; frame < 1200 && !lower(sim.officer); frame++) sim.step(dt, 0, 0)
  assert.equal(zone(sim.officer), link.line)
  until(sim, 'caught', 8)
  until(sim, 'calm', 4)
  assert.equal(zone(sim.player), 0)
}
for (const line of [12, 34, 67]) {
  const sim = world()
  const available = links.filter((l) => l.line === line)
  Object.assign(sim.player, available[0].entry)
  assert.ok(sim.transfer())
  sim.camera = 0
  const far = line === 67 ? pt(10, -148) : pt(35, available[0].base.z + 2)
  go(sim, far)
  go(sim, available.at(-1).exit)
  assert.ok(sim.transfer())
  assert.ok(!lower(sim.player))
}
console.log('Platform transfers, elevator exits and police transitions verified')
