import assert from 'node:assert/strict'
import { Station, pt, dist, clear, flights, spawn } from './station.ts'
import { car, timetable } from './station-train.ts'
import { Ledger } from './station-save.ts'
import { searchSeconds, captureCost } from './station-search.ts'
import { figure } from './station-people.ts'

const at = (p, x, z) => Object.assign(p, pt(x, z))
function setup(fps, level) {
  const game = new Station()
  game.random = () => 0.5
  at(game.player, 3.225, 4.315)
  assert(!game.hide())
  game.strike()
  assert.equal(game.search.level, 1)
  for (let i = 0; i < fps * 32 && game.phase !== 'pursuit'; i++) {
    game.step(1 / fps, 0, 0)
    if (game.phase === 'reporting' && game.search.level < level) game.strike()
  }
  assert.equal(game.phase, 'pursuit')
  assert.equal(game.search.level, level)
  assert.equal(game.search.fee, captureCost[level])
  assert.equal(game.search.duration, searchSeconds[level])
  assert(game.search.lastSeen)
  return game
}
function behind(game, fps, x = -17.4, z = -0.9) {
  at(game.player, x, z)
  assert(clear(game.player))
  for (let i = 0; i < fps * 0.5; i++) game.step(1 / fps, 0, 0)
  assert(
    !game.search.seen && game.canHide,
    [fps, game.search.level, x, z, game.search.seen].join(','),
  )
  assert(game.hide() && !game.hide())
  assert(game.search.left === game.search.duration)
  assert(dist(game.search.lastSeen, game.player) > 6)
}
for (const fps of [30, 60, 120]) {
  for (const heat of [1, 2, 3]) {
    const game = setup(fps, heat)
    behind(game, fps)
    const origin = { ...game.player },
      start = game.time,
      point = { ...game.search.lastSeen }
    let rediscovered = false
    for (let i = 0; i < fps * 18 && game.phase === 'pursuit'; i++) {
      game.step(1 / fps, 0, 0)
      if (game.search.hiding) assert.deepEqual(game.search.lastSeen, point)
      if (game.search.foundFor > 0 && !game.search.hiding) rediscovered = true
    }
    assert.equal(game.passengers.length, 12)
    if (heat === 1) {
      assert.equal(game.phase, 'calm')
      assert(
        !game.search.level && !game.search.left && !game.staff && !game.officer && !game.victim,
      )
      assert.equal(dist(game.player, origin), 0)
      assert(Math.abs(game.time - start - 6) < 1.05 / fps)
      assert.match(game.message, /逃げ切った/)
      assert(!rediscovered)
    } else {
      assert.equal(game.phase, 'caught')
      assert(rediscovered, 'reacquisition at level ' + heat)
      for (let i = 0; i < fps * 3 + 2; i++) game.step(1 / fps, 0, 0)
      assert.equal(dist(game.player, spawn), 0)
      assert(!game.search.level && !game.staff && !game.officer)
    }
    const safe = setup(fps, heat)
    behind(safe, fps, -56, 27)
    for (let i = 0; i < fps * safe.search.duration + 2 && safe.phase === 'pursuit'; i++)
      safe.step(1 / fps, 0, 0)
    assert.equal(safe.phase, 'calm')
    assert.equal(safe.passengers.length, 12)
    assert.equal(dist(safe.player, pt(-56, 27)), 0)
  }
  for (const action of ['walk', 'punch', 'kick', 'line-of-sight']) {
    const game = setup(fps, 1)
    behind(game, fps)
    for (let i = 0; i < fps * 0.7; i++) game.step(1 / fps, 0, 0)
    assert(game.search.hiding)
    if (action === 'line-of-sight') {
      at(game.officer, game.player.x + 0.8, game.player.z)
      game.step(1 / fps, 0, 0)
      assert(game.search.seen && game.search.foundFor > 0)
    } else if (action === 'walk') game.step(1 / fps, 1, 0)
    else if (action === 'punch') game.strike()
    else game.startKick()
    assert(!game.search.hiding && !game.search.left, action)
  }
  const game = setup(fps, 1)
  // While visible, waiting alone can never clear the incident.
  let active = 0
  for (let i = 0; i < fps * 20 && game.phase === 'pursuit'; i++) {
    if (game.search.seen) {
      active++
      assert(!game.canHide)
    }
    game.step(1 / fps, 0, 0)
  }
  assert(active > 0 && game.phase === 'caught')
}
const game = setup(60, 3)
game.search.lostFor = 3
game.player.stair = flights.find((f) => f.moving)
assert(!game.hide())
game.player.stair = undefined
game.train.clock = timetable.open + 1
at(game.player, car.x, car.z)
assert(!game.hide())
at(game.player, 0, -11)
at(game.officer, 0, -17)
game.officer.yaw = 0
assert(
  !game.search.canSee(game.officer, game.player) && !game.canHide,
  'turning away alone is not cover',
)
game.officer.yaw = Math.PI
assert(game.search.canSee(game.officer, game.player))
at(game.officer, 0.6, -11)
game.strike()
assert.equal(game.search.level, 3)
assert(game.officer.hit > 0)
for (const hero of ['girl', 'boy']) {
  const g = setup(60, 1)
  const rig = figure(hero, 0)
  rig.pose(g, g.time)
  const height = rig.hips.position.y
  behind(g, 60)
  for (let i = 0; i < 24; i++) {
    g.step(1 / 60, 0, 0)
    rig.pose(g, g.time)
  }
  assert(rig.hips.position.y < height - 0.14)
  g.step(1 / 60, 1, 0)
  for (let i = 0; i < 24; i++) {
    g.step(1 / 60, 0, 0)
    rig.pose(g, g.time)
  }
  assert(rig.hips.position.y > height - 0.08)
}
const ledger = new Ledger()
ledger.data.money = 63
ledger.data.bag.shop13 = 1
ledger.data.worn = 'shop13'
assert.equal(ledger.credit(-game.search.fee), -63)
assert.equal(ledger.data.money, 0)
assert.equal(ledger.pin.id, 'shop13')
console.log(
  '30/60/120 Hz: heat 1–3, search and rediscovery, movement, strikes, stairs, coach, two crouches, bounded capture cost passed',
)
