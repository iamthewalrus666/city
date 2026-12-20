import assert from 'node:assert/strict'
import * as T from 'three'
import { Station, pt, dist, clear, zone, spawn } from './station.ts'
import {
  TrainStop,
  car,
  landing2,
  timetable as times,
  inDoorway,
  aboard,
  inCoach,
} from './station-train.ts'
import { boardingGate, passengerCoach } from './station-train-view.ts'
import { places, Directions, Guide } from './station-routes.ts'

const where = (id) => places.find((p) => p.id === id)
const near = (a, b) => assert(Math.abs(a - b) < 1e-6, a + ' != ' + b)
function onPlatform(clock, p = landing2) {
  const s = new Station()
  s.passengers = []
  Object.assign(s.player, p)
  s.train.clock = clock
  return s
}
function go(s, seconds, forward = 0, side = 0, fps = 60) {
  for (let i = 0; i < Math.round(seconds * fps); i++) {
    s.step(1 / fps, forward, side)
    assert(
      clear(s.player) || s.train.canPass(s.player.x, s.player.z),
      'player outside the walkable area',
    )
    assert.equal(zone(s.player), 12)
  }
}

// Check the actual door leaf centres in their separate moving and fixed groups.
const platform = new T.Group(),
  coach = new T.Group()
const mat = new T.MeshBasicMaterial()
const ignore = () => {}
const gate = boardingGate(platform, ignore, ignore, mat)
const slide = passengerCoach(
  coach,
  ignore,
  ignore,
  mat,
  new T.BoxGeometry(),
  new T.CylinderGeometry(),
)
const train = new TrainStop()
for (let i = 0; i < times.cycle * 100; i++) {
  train.clock = i / 100
  gate(train)
  slide(train.doors)
  coach.position.x = train.offset
  const canBoard = train.clock >= times.open && train.clock <= times.close
  assert.equal(train.open, canBoard)
  assert.equal(train.canPass(car.doorX, car.screen), canBoard)
  if (!train.aligned) {
    assert.equal(train.screen, 0)
    assert.equal(train.doors, 0)
  }
  for (const group of [coach, platform]) {
    const leaves = group.children.filter((m) => m.isInstancedMesh)
    assert.equal(leaves.length, 2)
    const [l, r] = leaves.map((m) => m.getWorldPosition(new T.Vector3()).x)
    const opening = r - l - car.doorHalf
    if (canBoard) {
      near(opening, car.doorHalf * 2)
      near((l + r) / 2, car.doorX)
    }
    if (!train.aligned) near(opening, 0)
  }
}
assert(!clear(pt(car.doorX, car.screen)))
assert(!clear(pt(car.x, car.z)))
assert(clear(landing2))
train.clock = times.open
for (let x = -40; x < 40; x += 0.05) {
  assert(!clear(pt(x, car.screen + 0.12)))
  assert.equal(train.canPass(x, car.screen), Math.abs(x - car.doorX) <= car.doorHalf - 0.29)
  assert(!train.canPass(x, car.z - car.halfWidth))
  assert(!train.canPass(x, -98))
}
console.log('4,600 service times checked against train and platform door geometry')

for (const fps of [30, 60, 120]) {
  // Walking forward early must not put the player inside partially open doors.
  const s = onPlatform(times.stop - 1)
  const events = []
  s.onSound = (hz) => events.push(hz)
  go(s, 2.45, 1, 0, fps)
  assert(!inCoach(s.player) && !s.train.open)
  go(s, 1, 1, 0, fps)
  assert(aboard(s.player) && s.train.open)
  assert(!s.transfer())
  go(s, 0.95, -1, 0, fps)
  assert(!inCoach(s.player) && clear(s.player))
  go(s, times.warn - s.train.clock + 0.1, 0, 0, fps)
  assert(s.train.warning && s.train.remaining === 4)
  assert.deepEqual(events, [554, 744])
  go(s, times.close - s.train.clock + 0.5, 0, 0, fps)
  assert(!s.train.open && !inCoach(s.player))
  go(s, 6, 1, 0, fps)
  assert(s.train.offset < 0 && !inCoach(s.player))
  // A new cycle must also be usable.
  go(s, times.cycle - s.train.clock + times.open + 1, 1, 0, fps)
  assert(aboard(s.player) && s.train.open)
  s.reset()
  assert.equal(s.train.clock, 11)
  assert(!s.train.returning && !s.train.held && dist(s.player, spawn) === 0)

  // Keep the threshold occupied for longer than a complete timetable cycle,
  // then clear it toward the train or back onto the platform.
  for (const sign of [-1, 1]) {
    const hold = onPlatform(times.close - 0.6)
    go(hold, 0.25, 1, 0, fps)
    assert(inDoorway(hold.player))
    go(hold, times.cycle + 1, 0, 0, fps)
    assert(hold.train.held && hold.train.open && hold.train.warning)
    near(hold.train.clock, times.close)
    near(hold.train.offset, 0)
    go(hold, 0.4, sign, 0, fps)
    if (sign > 0) assert(hold.train.returning)
    else assert(!hold.train.returning && !hold.train.open)
    go(hold, 3, 0, 0, fps)
    assert(hold.train.offset < 0 && !inCoach(hold.player) && !hold.train.held)
  }

  // A straight approach also works at the margins. Walking the length of
  // the aisle, then into both seat rows, must not leak onto either track.
  for (const side of [-1, 1]) {
    const s = onPlatform(times.open, pt(car.doorX + 0.74 * side, landing2.z))
    go(s, 1, 1, 0, fps)
    assert(aboard(s.player))
    go(s, 3.4, 0, side, fps)
    assert((s.player.x - car.x) * side > car.halfLength - 0.6)
    for (const direction of [1, -1]) {
      go(s, 0.6, direction, 0, fps)
      assert(Math.abs(s.player.z - car.z) <= car.aisle - 0.29)
    }
    const journey = new Directions(where('clock')).from(s.player)
    assert(journey && journey.points.some((p) => p.passage))
    near(journey.points[1].x, car.doorX)
    near(journey.points[2].z, landing2.z)
    const guide = new Guide()
    guide.select(where('2'), s)
    guide.update(s)
    assert(guide.target)
    s.train.clock = times.close - 0.001
    s.startKick()
    const origin = { ...s.player }
    s.step(1 / fps, 0, 0)
    assert(s.train.returning && !s.kick)
    assert(dist(origin, s.player) <= 3.45 / fps + 1e-6)
    let frames = 0
    while (s.train.returning && frames++ < fps * 6) {
      const prev = { ...s.player }
      s.startKick()
      s.strike()
      s.step(1 / fps, 1, side)
      assert(s.kick <= 0 && s.punch <= 0)
      assert(clear(s.player) || s.train.canPass(s.player.x, s.player.z))
      if (s.train.returning) {
        assert(dist(prev, s.player) <= 3.45 / fps + 1e-6)
        assert(s.train.open && s.train.offset === 0)
      }
    }
    assert(!s.train.returning && !s.train.open)
    assert(dist(s.player, landing2) < 0.16)
    assert.match(s.message, /ホームへ戻りました/)
    guide.update(s)
    assert(!guide.target)
    go(s, 3, 1, 0, fps)
    assert(!inCoach(s.player) && s.train.offset < 0)
  }
}
console.log(
  'Boarding, manual exit, vestibule holds, warning, return and restart passed at 30/60/120 Hz',
)

// The officer must wait on the platform, even while the player holds a door.
const chase = new Station()
chase.random = () => 0.5
Object.assign(chase.player, pt(3, 4))
chase.strike()
for (let i = 0; chase.phase !== 'pursuit' && i < 2000; i++) chase.step(1 / 60, 0, 0)
assert.equal(chase.phase, 'pursuit')
Object.assign(chase.player, pt(car.doorX, car.screen))
Object.assign(chase.officer, landing2)
chase.train.clock = times.close - 0.01
chase.strike()
assert.equal(chase.officer.hit, 0)
assert(!chase.target(1.92))
go(chase, 2)
assert.equal(chase.phase, 'pursuit')
assert(clear(chase.officer) && chase.train.held)
go(chase, 0.5, -1)
assert.equal(chase.phase, 'caught')
console.log('Returning routes leave via the open door. Pursuit cannot catch through the screen.')
