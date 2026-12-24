import assert from 'node:assert/strict'
import { Station, pt, clear, links, kickDuration } from './station.ts'
import { Search } from './station-search.ts'
import { car, inDoorway, timetable } from './station-train.ts'

const dt = 1 / 60
function world() {
  const sim = new Station()
  sim.random = () => 0.5
  return sim
}
function until(sim, phases, limitSeconds) {
  for (let i = 0; i < limitSeconds * 60; i++) {
    if (phases.includes(sim.phase)) return true
    sim.step(dt, 0, 0)
  }
  return phases.includes(sim.phase)
}

// 1. Spamming punches at the staff member must not freeze the incident:
// stun decays below the punch cooldown, so reporting eventually starts.
{
  const sim = world()
  const victim = sim.passengers.find((p) => p.role === 'seat' && p.x > 0 && p.z > 0)
  // Stand south of the victim, on the staff member's approach route.
  Object.assign(sim.player, pt(victim.x, victim.z + 0.8))
  sim.strike()
  assert.equal(sim.phase, 'responding')
  let punches = 0
  let progressed = false
  for (let i = 0; i < 30 * 60; i++) {
    if (sim.phase === 'reporting' || sim.phase === 'called' || sim.phase === 'pursuit') {
      progressed = true
      break
    }
    if (sim.punch <= 0 && sim.kick <= 0 && sim.target(1.65) === sim.staff) {
      sim.strike()
      punches++
    }
    sim.step(dt, 0, 0)
  }
  assert(progressed, 'staff incident never progressed under punch spam, phase=' + sim.phase)
  assert(punches >= 2, 'expected repeated punches, got ' + punches)
  console.log('regression: staff punch spam still reaches reporting after', punches, 'punches')
}

// 2. Spamming punches at the officer must end in capture: decayed stuns
// leave gaps, and repeat hits no longer fully reset the arrest timer.
{
  const sim = world()
  Object.assign(sim.player, pt(3.8, 2.79))
  sim.strike()
  assert(until(sim, ['pursuit'], 60), 'never reached pursuit, phase=' + sim.phase)
  let punches = 0
  let caught = false
  for (let i = 0; i < 30 * 60; i++) {
    if (sim.phase === 'caught') {
      caught = true
      break
    }
    if (sim.punch <= 0 && sim.kick <= 0 && sim.target(1.65) === sim.officer) {
      sim.strike()
      punches++
    }
    sim.step(dt, 0, 0)
  }
  assert(caught, 'officer never arrested player under punch spam, phase=' + sim.phase)
  console.log('regression: officer punch spam still ends in capture after', punches, 'punches')
}

// 3. One large step must not tunnel through a wall: sprinting north at
// dt=0.15 would move 1.5 m in a single destination-only collision test,
// clean over the divider at z=-25. Internal substeps must stop the player.
{
  const sim = world()
  Object.assign(sim.player, pt(-22.5, -24.4))
  sim.camera = 0
  assert(clear(sim.player))
  sim.step(0.15, 1, 0, true)
  assert(sim.player.z > -25.2, 'player tunnelled through divider to z=' + sim.player.z)
  assert(clear(sim.player), 'player ended inside geometry at ' + JSON.stringify(sim.player))
  console.log('regression: large-dt sprint stopped at divider, z=' + sim.player.z.toFixed(2))
}

// 4. A whiffed kick at the officer caps the arrest timer at half the
// capture threshold instead of handing back a fully charged timer.
// The officer is held stunned and out of reach so the timer cannot be
// reset by distance before contact; this isolates the cap itself.
{
  const sim = world()
  Object.assign(sim.player, pt(3.8, 2.79))
  sim.strike()
  assert(until(sim, ['pursuit'], 60), 'never reached pursuit, phase=' + sim.phase)
  const officer = sim.officer
  Object.assign(officer, pt(sim.player.x + 4, sim.player.z))
  officer.hit = 5
  sim.arrestTime = 0.31
  sim.kick = kickDuration
  sim.kickTarget = officer
  for (let i = 0; i < 20; i++) sim.step(dt, 0, 0)
  assert(sim.arrestTime <= 0.16, 'arrest timer not capped after kick miss: ' + sim.arrestTime)
  assert.equal(sim.phase, 'pursuit')
  console.log('regression: kick miss caps arrest timer at', sim.arrestTime)
}

// 5. Same-stair sight is range-capped, not omniscient.
{
  const search = new Search({ lower: () => false, clear: () => true, line: () => true })
  const stair = links.find((l) => l.code === 'F')
  const other = links.find((l) => l.code === 'P')
  const officer = { x: 0, z: 0, yaw: 0, hit: 0, stair }
  assert(search.canSee(officer, { x: 5, z: 0, stair }), 'near same-stair player should be seen')
  assert(!search.canSee(officer, { x: 9.5, z: 0, stair }), 'far end of stair should not be seen')
  assert(!search.canSee(officer, { x: 1, z: 0, stair: other }), 'different stair should not be seen')
  console.log('regression: same-stair sight is range-capped')
}

// 6. Holding the train doorway eventually times out and returns the
// player to the platform instead of freezing departure forever.
// (Limit is 60 s, above the ~47 s hold station-train-test exercises.)
{
  const sim = world()
  sim.passengers = []
  Object.assign(sim.player, pt(car.doorX, car.screen))
  sim.train.clock = timetable.close - 0.01
  let heldSeen = false
  for (let i = 0; i < 75 * 60; i++) {
    sim.step(dt, 0, 0)
    if (sim.train.held) heldSeen = true
  }
  assert(heldSeen, 'doorway hold never engaged')
  assert(!sim.train.held, 'train still held after timeout')
  assert(!inDoorway(sim.player), 'player still in doorway after timeout')
  console.log('regression: doorway hold times out and clears the threshold')
}

console.log('station regressions passed')
