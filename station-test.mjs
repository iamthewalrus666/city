import assert from 'node:assert/strict'
import {
  links,
  worldPoint,
  floorHeight,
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

function walkSteps(sim, l, down) {
  const p = sim.player
  let moved = false,
    landingFrames = 0
  for (let i = 0; i < 260; i++) {
    const a = worldPoint(p)
    sim.step(dt, 0, l.dir * (down ? -1 : 1))
    const b = worldPoint(p)
    assert.ok(
      Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.095,
      'Non-continuous movement at ' + l.code,
    )
    assert.ok(down ? b.y <= a.y : b.y >= a.y)
    if (p.stair) {
      assert.equal(p.stair, l)
      moved = true
      if (Math.abs(b.y + floorHeight / 2) < 0.001) landingFrames++
    } else if (moved) {
      assert.equal(lower(p), down)
      assert.equal(zone(p), down ? l.line : 0)
      assert.ok(clear(p))
      if (!l.moving) assert.ok(landingFrames >= 17)
      return
    }
  }
  assert.fail('Blocked walking ' + l.code + ' ' + JSON.stringify(p))
}
for (const l of links) {
  const sim = world()
  const p = sim.player
  assert.ok(clear(l.entry) && clear(l.exit), 'Blocked landing at ' + l.code)
  go(sim, l.entry)
  if (l.lift) {
    assert.equal(nearLink(p), l)
    assert.ok(sim.transfer())
    assert.equal(zone(p), l.line)
    assert.equal(nearLink(p), l)
    assert.ok(sim.transfer())
    assert.equal(zone(p), 0)
    assert.ok(dist(p, l.entry) < 0.01)
  } else if (l.moving) {
    const up = l.kind === 'up'
    if (!up) Object.assign(p, l.exit)
    for (let i = 0; i < 80; i++) sim.step(dt, 0, up ? -l.dir : l.dir)
    assert.ok(!p.stair && lower(p) !== up)
    Object.assign(p, up ? l.exit : l.entry)
    walkSteps(sim, l, !up)
  } else {
    assert.ok(!sim.transfer())
    for (let i = 0; i < 83; i++) sim.step(dt, 0, -l.dir)
    assert.equal(p.stair, l)
    const center = worldPoint(p)
    for (let i = 0; i < 25; i++) sim.step(dt, 0, 0)
    assert.deepEqual(center, worldPoint(p))
    for (let i = 0; i < 30; i++) sim.step(dt, 1, 0)
    assert.ok(Math.abs(p.z - l.top.z) < l.top.d / 2 - 0.3)
    for (let i = 0; i < 84; i++) sim.step(dt, 0, l.dir)
    assert.ok(!p.stair && !lower(p))
    Object.assign(p, l.entry)
    walkSteps(sim, l, true)
    walkSteps(sim, l, false)
  }
  if (l.line === 'outside') {
    assert.ok(!sim.inside && sim.crossings === 1 && sim.lastGate === '東改札口')
    assert.ok(!clear(pt(27, -80)))
  } else assert.ok(sim.inside && sim.crossings === 0)
  if (l.moving) continue
  sim.reset()
  Object.assign(sim.player, pt(3, 4))
  sim.strike()
  until(sim, 'called')
  Object.assign(sim.player, l.entry)
  if (l.lift) assert.ok(sim.transfer())
  else walkSteps(sim, l, true)
  until(sim, 'pursuit')
  let onStair = false
  for (let i = 0; i < 1800 && sim.phase === 'pursuit'; i++) {
    const before = worldPoint(sim.officer)
    sim.step(dt, 0, 0)
    const now = worldPoint(sim.officer)
    if (sim.officer.stair) onStair = true
    assert.ok(
      Math.hypot(before.x - now.x, before.y - now.y, before.z - now.z) < 0.12,
      'Officer jumped floors',
    )
  }
  assert.ok(onStair, 'Officer missed stairs ' + l.code)
  assert.equal(
    sim.phase,
    'caught',
    'Failed pursuit at ' + l.code + ' ' + JSON.stringify([sim.officer, sim.route[0]]),
  )
  until(sim, 'calm', 4)
  assert.equal(zone(sim.player), 0)
}
for (const line of [1, 12, 34, 67]) {
  const sim = world()
  const [west, east] = links.filter((l) => l.line === line && l.kind === 'stairs')
  go(sim, west.entry)
  walkSteps(sim, west, true)
  const far = line === 67 ? pt(10, -148) : pt(line === 1 ? 21.5 : 35, west.base.z + 2)
  go(sim, far)
  go(sim, east.exit)
  walkSteps(sim, east, false)
  assert.ok(!lower(sim.player))
}
console.log(
  'Continuous stair travel, landings, handrails, lifts, escalators, platform loops and police pursuit passed',
)

for (const l of links.filter((l) => l.moving)) {
  const sim = world()
  const up = l.kind === 'up'
  Object.assign(sim.player, up ? l.exit : l.entry)
  for (let frame = 0; frame < 20; frame++) sim.step(dt, 0, up ? l.dir : -l.dir)
  assert.equal(sim.player.stair, l)
  for (let frame = 0; frame < 470; frame++) sim.step(dt, 0, 0)
  assert.ok(!sim.player.stair && lower(sim.player) !== up && clear(sim.player))
}
// A player going through the east gate can reach S, but cannot cross from
// the street-side foyer into the paid arrivals platform at ground level.
{
  const sim = world()
  const s = links.find((l) => l.code === 'S')
  go(sim, s.entry)
  walkSteps(sim, s, true)
  go(sim, pt(39, -75))
  const paid = pt(21, -80)
  assert.ok(dist(routeTo(sim.player, paid).at(-1), paid) > 5)
  go(sim, s.exit)
  walkSteps(sim, s, false)
  go(sim, along(gates[2], -pitch / 2, -2.3))
  assert.ok(sim.inside && sim.crossings === 2)
}
// There must be a walkable path between all stair mouths and the lift
// on the same island. A station sign or a relocated kiosk can cut it off.
for (const a of links) {
  for (const b of links.filter((l) => l !== a && l.line === a.line)) {
    const route = routeTo(a.exit, b.exit)
    assert.ok(
      route.length && dist(route.at(-1), b.exit) < 0.5,
      'No route from ' + a.code + ' to ' + b.code,
    )
  }
}
console.log('Automatic escalator rides, fare boundary and all same-platform paths passed')
