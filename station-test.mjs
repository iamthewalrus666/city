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
  lateral,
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
        sim.step(
          dt,
          g.axis === 'z' ? -g.sign * direction : 0,
          g.axis === 'x' ? g.sign * direction : 0,
        )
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

// The passenger stays beside both responders. Neither a second incident nor
// immediate capture should swallow the player's counterattack.
for (const fps of [30, 60, 120]) {
  for (const kick of [false, true]) {
    const sim = world()
    const frames = (count) => {
      for (let i = 0; i < count; i++) sim.step(1 / fps, 0, 0)
    }
    Object.assign(sim.player, pt(3.225, 4.315))
    sim.strike()
    const victim = sim.victim
    const staff = sim.staff
    const attack = (who) => {
      if (kick) {
        sim.startKick()
        assert.equal(sim.kickTarget, who)
        frames(Math.floor(fps * 0.27))
        assert.equal(who.hit, 0)
        frames(1)
      } else sim.strike()
      assert(who.hit > 0 && !who.phone && who.walk === 0)
      assert(sim.impactTime > 0 && dist(sim.impact, worldPoint(who)) < 1e-6)
      assert.equal(sim.impact.y, worldPoint(who).y + 1.24)
      assert.equal(sim.victim, victim)
      assert.equal(sim.staff, staff)
      assert.equal(sim.passengers.length, 12)
    }
    until(sim, 'reporting')
    attack(staff)
    frames(Math.ceil(1.1 * fps))
    assert(staff.hit === 0 && staff.phone)
    until(sim, 'called')
    until(sim, 'pursuit')
    const officer = sim.officer
    for (let i = 0; i < fps * 15 && sim.arrestTime < 0.2; i++) frames(1)
    assert(sim.arrestTime >= 0.2 && sim.phase === 'pursuit')
    attack(officer)
    assert.equal(sim.arrestTime, 0)
    const start = pt(officer.x, officer.z)
    for (let i = 0; i < Math.round(fps * 0.65); i++) sim.step(1 / fps, 0, -1)
    assert.equal(dist(start, officer), 0)
    assert(sim.phase === 'pursuit' && dist(officer, sim.player) > 1.65)
    until(sim, 'caught')
    assert(officer.hit === 0 && dist(start, officer) > 0.3)
    until(sim, 'calm', 4)
    assert(!sim.staff && !sim.officer && !sim.arrestTime && !sim.impact)
  }
}
console.log('Staff and police punches, kicks, recovery and capture passed at 30/60/120 Hz')

// A walker crosses the staff route while the player stands by the south bench.
for (const seed of [142, 148, 192]) {
  const sim = world(seed * 1846 + 11)
  for (let i = 0; i < 81; i++) sim.step(dt, i >= 54 ? 1 : 0, i >= 9 && i < 54 ? 1 : 0)
  sim.strike()
  until(sim, 'reporting')
  assert(dist(sim.staff, sim.player) >= 0.55)
  assert.equal(sim.target(1.65), sim.staff)
}

{
  const sim = world()
  Object.assign(sim.player, pt(3, 4))
  sim.strike()
  until(sim, 'pursuit')
  const officer = sim.officer
  // Opposite sides of a solid divider within punch range.
  Object.assign(sim.player, pt(-22.5, -24.4))
  Object.assign(officer, pt(-22.5, -25.6))
  assert(clear(sim.player) && clear(officer))
  sim.strike()
  assert.equal(officer.hit, 0)
  assert(!sim.target(1.92))
  // Moving off before contact must cancel the kick.
  Object.assign(sim.player, pt(0, -89))
  Object.assign(officer, pt(1, -89))
  sim.punch = 0
  sim.startKick()
  assert.equal(sim.kickTarget, officer)
  officer.x = 6
  for (let i = 0; i < 42; i++) sim.step(dt, 0, 0)
  assert.equal(officer.hit, 0)
  Object.assign(officer, pt(1, -89))
  sim.strike()
  assert(officer.hit > 0)
  assert.equal(sim.impact.y, -floorHeight + 1.24)
  assert.equal(sim.impact.z, worldPoint(officer).z)
  const stair = links.find((l) => l.code === 'F')
  Object.assign(sim.player, { x: stair.lip - 4, z: stair.top.z, stair })
  Object.assign(officer, pt(sim.player.x + 0.75, sim.player.z))
  assert(!sim.target(1.65))
  officer.stair = stair
  assert.equal(sim.target(1.65), officer)
}
console.log('Attack reach respects dividers, stair levels, kick contact and platform height')
for (const facing of [true, false]) {
  const sim = world()
  Object.assign(sim.player, pt(3, 4))
  sim.strike()
  until(sim, 'pursuit')
  Object.assign(sim.player, pt(0, -89), { yaw: facing ? -Math.PI / 2 : Math.PI / 2 })
  Object.assign(sim.officer, pt(2.25, -89))
  sim.startKick()
  assert.equal(sim.kickTarget, undefined)
  for (let i = 0; i < 18; i++) sim.step(dt, 0, 0)
  assert.equal(sim.officer.hit > 0, facing)
}
console.log('An approaching officer can run into a kick from the front only')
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
  if (typeof l.line === 'string') {
    assert.ok(!sim.inside && sim.crossings === 1, l.code + ' gate boundary')
    if (l.code === 'S') assert.equal(sim.lastGate, '東改札口')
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
for (const line of [1, 12, 34]) {
  const sim = world()
  const [west, east] = links.filter((l) => l.line === line && l.kind === 'stairs')
  go(sim, west.entry)
  walkSteps(sim, west, true)
  const far = pt(line === 1 ? 21.5 : 35, west.base.z + 2)
  go(sim, far)
  go(sim, east.exit)
  walkSteps(sim, east, false)
  assert.ok(!lower(sim.player))
}
// The outside face of track 4 has a wall and a closed emergency door.
// Its only normal way back in the game is its own stair, not the bay for 6/7.
{
  const byCode = (id) => links.find((l) => l.code === id)
  const d = byCode('D'),
    n = byCode('N')
  assert.equal(d.line, 4)
  assert.equal(n.line, 67)
  assert.equal(byCode('J').line, 'outside')
  assert.equal(byCode('I').kind, 'up')
  const sim = world()
  go(sim, d.entry)
  walkSteps(sim, d, true)
  go(sim, pt(33, -113))
  assert.equal(zone(sim.player), 4)
  assert.ok(dist(routeTo(sim.player, n.exit).at(-1), n.exit) > 1)
  go(sim, d.exit)
  walkSteps(sim, d, false)
  go(sim, n.entry)
  walkSteps(sim, n, true)
  go(sim, pt(10, -148))
  const up = byCode('I')
  go(sim, up.exit)
  walkSteps(sim, up, false)
  assert.ok(sim.inside && sim.crossings === 0)
}
{
  const sim = world()
  go(sim, pt(13, 43))
  assert.ok(!clear(pt(6.55, 32)) && !clear(pt(6.55, 55)))
  go(sim, pt(13, 55))
  assert.equal(sim.lastGate, '南東改札口')
  assert.ok(!sim.inside && sim.crossings === 1)
  go(sim, pt(25, 55))
  go(sim, pt(25, 22))
  assert.ok(!sim.inside && sim.crossings === 1)
  go(sim, along(gates[2], -pitch / 2, -2.3))
  assert.equal(sim.lastGate, '東改札口')
  assert.ok(sim.inside && sim.crossings === 2)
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

// Kick windup, single impact, recovery, missed strike and reset.
{
  const sim = world()
  Object.assign(sim.player, pt(3, 4.41))
  const target = sim.passengers[7]
  sim.startKick()
  sim.strike()
  assert.ok(sim.kick > 0 && sim.punch === 0)
  for (let i = 0; i < 15; i++) sim.step(dt, 0, 0)
  assert.equal(sim.phase, 'calm')
  assert.equal(target.hit <= 0, true)
  for (let i = 0; i < 3; i++) sim.step(dt, 0, 0)
  assert.equal(sim.phase, 'responding')
  assert.equal(sim.victim, target)
  const cooldown = sim.kick
  sim.startKick()
  assert.equal(sim.kick, cooldown)
  assert.ok(sim.impactTime > 0 && target.hit > 1.8)
  until(sim, 'called')
  until(sim, 'caught')
  until(sim, 'calm', 4)
  assert.equal(sim.kick, 0)
  assert.equal(sim.impact, undefined)
  sim.startKick()
  for (let i = 0; i < 45; i++) sim.step(dt, 0, 0)
  assert.equal(sim.phase, 'calm')
  assert.equal(sim.impact, undefined)
  Object.assign(sim.player, pt(3, 4.41))
  sim.startKick()
  sim.kickTarget.x += 4
  for (let i = 0; i < 45; i++) sim.step(dt, 0, 0)
  assert.equal(sim.phase, 'calm')
}
{
  const sim = world()
  const pick = (code) => links.find((l) => l.code === code)
  go(sim, pick('J').entry)
  assert.equal(sim.lastGate, '南改札口')
  walkSteps(sim, pick('J'), true)
  go(sim, pt(11.8, -68))
  assert.ok(!clear(pt(7.8, -74)) && clear(pt(7.8, -68)))
  go(sim, pick('S').exit)
  walkSteps(sim, pick('S'), false)
  go(sim, along(gates[2], -pitch / 2, -2.3))
  assert.equal(sim.crossings, 2)
  assert.equal(sim.inside, true)
}
for (const [end, gate] of [
  [pt(-42, 28), '南改札口'],
  [pt(48, -26), '北改札口'],
  [pt(48, 21), '東改札口'],
]) {
  const sim = world()
  go(sim, end)
  assert.ok(!sim.inside && sim.lastGate === gate, gate + ' via ' + sim.lastGate)
}
for (const x of [-11, 21]) {
  const sim = world()
  const l = links.find((l) => l.code === 'N')
  go(sim, l.entry)
  walkSteps(sim, l, true)
  go(sim, pt(x, -146))
  assert.equal(zone(sim.player), 67)
}
console.log(
  'Kick timing and misses, public south crossing, station bridges and side platforms passed',
)

// Close all ticket lanes in a copy of the walking grid. Check every reachable
// cell, including corners that would never appear on a shortest route.
function regions(x0, z0, width, depth, step) {
  const nx = Math.round(width / step),
    nz = Math.round(depth / step)
  const grid = new Int16Array(nx * nz)
  for (let i = 0; i < grid.length; i++) {
    const p = pt(x0 + (i % nx) * step, z0 + Math.floor(i / nx) * step)
    if (
      clear(p) &&
      !gates.some(
        (g) => Math.abs(fromGate(g, p)) <= step && Math.abs(lateral(g, p)) <= (pitch * g.lanes) / 2,
      )
    )
      grid[i] = -1
  }
  let count = 0
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] !== -1) continue
    const queue = [i]
    grid[i] = ++count
    for (const j of queue) {
      for (const k of [j - 1, j + 1, j - nx, j + nx]) {
        if (grid[k] !== -1) continue
        grid[k] = count
        queue.push(k)
      }
    }
  }
  const at = ({ x, z }) => grid[Math.round((x - x0) / step) + nx * Math.round((z - z0) / step)]
  return { count, at }
}
for (const step of [0.25, 0.2]) {
  const up = regions(-66, -40, 132, 100, step)
  const ground = regions(-51, -153, 98, 93, step)
  assert.equal(up.count, 4, 'With gates closed: paid hall, north, southwest and east/southeast')
  const sides = gates.map((g) => up.at(along(g, g.lanes % 2 ? 0 : pitch / 2, 2.3)))
  assert.ok(sides.every((side) => side > 0 && side !== up.at(spawn)))
  assert.equal(sides[2], sides[3])
  assert.equal(new Set(sides).size, 3)
  for (const [x, z, side] of [
    [59, -26, 0],
    [-55, 28, 1],
    [55, 22, 2],
    [55, 50, 2],
    [34, 56, 2],
  ]) {
    assert.equal(
      up.at(pt(x, z)),
      sides[side],
      'public plaza reachable without crossing another gate',
    )
  }
  for (const l of links) {
    assert.equal(up.at(l.entry) === up.at(spawn), typeof l.line === 'number', l.code)
    assert.ok(ground.at(l.exit) > 0, l.code)
    for (const other of links)
      assert.equal(
        ground.at(l.exit) === ground.at(other.exit),
        l.line === other.line,
        l.code + ' / ' + other.code,
      )
  }
  assert.equal(ground.count, 7, 'Separate boarding, alighting and street zones')
}
console.log('Sealed-gate walkability scan passed on both floors at 25 cm and 20 cm')
