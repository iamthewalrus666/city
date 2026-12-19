import assert from 'node:assert/strict'
import {
  Station,
  beltPitch,
  drop,
  escalatorSpeed,
  flight,
  flights,
  flightSteps,
  floorHeight,
  landing,
  progress,
  run,
  tread,
  treadHeight,
  worldPoint,
  kickContact,
  kickDuration,
  dist,
} from './station.ts'
import { figure } from './station-people.ts'
import { sole } from './station-motion.ts'

for (const l of flights) {
  const offset = l.kind === 'up' ? -1 : 1
  const pitch = l.moving ? beltPitch : tread
  if (!l.moving) assert.equal(treadHeight(l, flight + landing / 2, 0), -floorHeight / 2)
  for (const time of [0, 0.043, 0.19, 2.32, 10.1]) {
    const shift = l.moving ? (((time * escalatorSpeed) % pitch) - pitch / 2) * offset : 0
    for (let i = 0; i < 2 * flightSteps; i++) {
      const center = (i + 0.5) * pitch + shift + (!l.moving && i >= flightSteps ? landing : 0)
      for (const x of [-0.44, 0, 0.44]) {
        const s = center + x * pitch
        if (l.moving && (s < 0.21 || s > run - 0.21)) continue
        assert.ok(Math.abs(treadHeight(l, s, time) + drop(l, center)) < 1e-8, l.code)
      }
    }
  }
}

let legs = 0,
  contacts = 0,
  stepDelta = 0,
  peak,
  error = 0
for (const role of ['girl', 'boy']) {
  const model = figure(role, 0)
  const dt = 1 / 60
  for (const l of flights) {
    for (const down of l.moving ? [l.kind === 'down'] : [false, true]) {
      for (const speed of [1, 0.48]) {
        const sim = new Station()
        sim.passengers = []
        Object.assign(sim.player, down ? l.entry : l.exit)
        let lastHip,
          lastS,
          entered = false
        for (let i = 0; i < 1000; i++) {
          const dir = (down ? -1 : 1) * l.dir
          const onBelt =
            l.moving &&
            entered &&
            speed < 1 &&
            progress(sim.player, l) > 0.34 &&
            progress(sim.player, l) < run - 0.34
          sim.step(dt, 0, onBelt ? 0 : dir * speed)
          const p = sim.player,
            pos = worldPoint(p)
          model.pose(sim, sim.time)
          if (onBelt) assert(p.walk < 1e-8)
          const hip = model.hips.matrixWorld.elements[13]
          const s = progress(p, l)
          if (lastHip != null && Math.abs(lastHip - hip) > stepDelta) {
            stepDelta = Math.abs(lastHip - hip)
            peak = { role, l: l.code, speed, down, i, hip, lastHip, lastS, s }
          }
          lastHip = hip
          lastS = s
          for (let k = 0; k < 2; k++) {
            const m = model.ankles[k].matrixWorld.elements
            const y = m[13] - sole * model.root.scale.y
            const ground = p.stair ? treadHeight(l, (l.lip - m[12]) * l.dir, sim.time) : pos.y
            legs++
            assert(
              Number.isFinite(y) && y >= ground - 1e-6,
              'sole below tread ' + JSON.stringify({ k, l: l.code, s, y, ground }),
            )
            if (model.feet[k].lift < 1e-7) {
              contacts++
              error = Math.max(error, Math.abs(y - ground))
            }
          }
          if (p.stair) entered = true
          else if (entered) break
        }
        assert(entered && !sim.player.stair)
      }
    }
  }
}
console.log({ legs, contacts, error, stepDelta, peak })
assert(error < 1e-6)
assert(stepDelta < 0.06)

// Verify support legs in the actual articulated meshes, not only the IK targets.
for (const role of ['girl', 'boy']) {
  const sim = new Station(),
    model = figure(role, 0)
  sim.passengers = []
  Object.assign(sim.player, { x: 0, z: -89 })
  let planted = []
  for (let i = 0; i < 160; i++) {
    const side = i < 90 ? -1 : i < 125 ? 1 : 0
    sim.step(1 / 60, 0, side)
    const previous = model.root.rotation.y
    model.pose(sim, sim.time)
    if (i === 90) {
      const turn = Math.abs(model.root.rotation.y - previous)
      assert(turn > 0 && turn < 1, 'turn should ease in')
    }
    for (const [k, f] of model.feet.entries()) {
      const m = model.ankles[k].matrixWorld.elements
      if (i < 90 && f.lift === 0) {
        if (planted[k] != null) assert(Math.abs(planted[k] - m[12]) < 0.000001, 'stance foot drift')
        planted[k] = m[12]
      } else planted[k] = null
    }
  }
  assert(
    model.feet.every((f) => Math.abs(f.forward) < 0.0015 && f.lift < 0.0015),
    'stop settles',
  )
  for (const mode of ['moving', 'away', 'air']) {
    const s = new Station()
    let hits = 0
    s.onSound = (hz) => {
      if (hz === 72) hits++
    }
    if (mode !== 'air') Object.assign(s.player, { x: 3, z: 4.41 })
    if (mode !== 'away') s.step(0.01, 1, 0)
    const start = { ...s.player }
    s.startKick()
    if (mode === 'away') s.kickTarget.x += 4
    let knee, contact
    for (let i = 1; i <= Math.round(kickDuration * 100); i++) {
      s.startKick()
      s.strike()
      s.step(0.01, 0, 1)
      model.pose(s, s.time)
      assert(Math.abs(s.kick - (kickDuration - i / 100)) < 1e-9 && s.punch <= 0)
      const left = model.ankles[0].matrixWorld.elements
      // Input resumes in the last 120 ms. Only require support during the
      // planted phase, after the weight transfer and before the next stride.
      if (i >= 8 && i <= 53)
        assert(Math.abs(left[13] - sole * model.root.scale.y) < 1e-6, 'support leg during kick')
      const right = model.ankles[1].matrixWorld.elements
      const distance = Math.hypot(right[12] - s.player.x, right[14] - s.player.z)
      if (i === 15) knee = distance
      if (i === kickContact * 100) contact = distance
      assert.equal(hits, Number(mode === 'moving' && i >= kickContact * 100))
      if (i === 45 && mode === 'moving') assert(dist(s.player, start) > 0.4)
    }
    assert(contact > knee + 0.4 && contact > 0.7, 'kick should extend at impact')
    assert.equal(s.kick, 0)
    s.startKick()
    assert.equal(s.kick, kickDuration)
  }
}
console.log(
  'Foot planting, turning, stop, running kicks, misses, target escape and repeat input passed',
)
