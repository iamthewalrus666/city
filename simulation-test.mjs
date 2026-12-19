import { Game, fresh, distance } from './game.ts'
import assert from 'node:assert/strict'
import test from 'node:test'

const blocks = []
for (let k = -5; k < 5; k++)
  for (let j = -5; j < 5; j++) {
    if ((j + k) % 4 === 0 || (j === -1 && k === -1) || (j >= 2 && j < 4 && k >= 1 && k < 3)) continue
    for (const dx of [16, 34])
      for (const dz of [16, 34]) blocks.push({ x: j * 50 + dx, z: k * 50 + dz, r: 7, h: 22 })
  }
const setup = (mode = 'free') => {
  const g = new Game(fresh(), blocks)
  g.start(mode)
  const run = (n, forward = 0, side = 0, drift = false) => {
    for (let j = 0; j < n; j++) g.step(1 / 60, { forward, side, drift })
  }
  return { g, run }
}
test('Own car, parked patrol and stopped traffic have distinct boarding rules', () => {
  const { g, run } = setup()
  g.x = -3
  g.z = 47
  g.board()
  assert.equal(g.ride, g.own)
  g.board()
  g.board()
  assert.equal(g.heat, 0)
  g.board()
  g.x = 6
  g.z = 15
  g.board()
  run(55)
  assert(g.ride.police && g.heat >= 3)
  g.start('free')
  const c = g.cars.find((v) => v.owner === 'street')
  g.x = c.x
  g.z = c.z - 1
  c.speed = 9
  assert.equal(g.near(), null)
  c.speed = 2
  g.board()
  run(55)
  assert.equal(g.ride, c)
  assert(c.stolen && !c.driver)
  assert(g.people.length > 40)
})
test('Combos, a witness, friends, dodges and recovery', () => {
  const { g, run } = setup()
  const target = g.people[0],
    buddy = g.people[1]
  g.strike()
  assert.equal(target.hp, 53)
  assert.equal(buddy.state, 'fight')
  assert(g.heat > 0)
  for (let i = 0; i < 3; i++) {
    run(19)
    g.strike()
  }
  assert.equal(g.move, 'kick')
  assert.equal(target.hp, 0)
  g.roll(1, 0)
  assert(g.dodge > 0)
  const hp = g.hp
  g.hurt(15)
  assert.equal(hp, g.hp)
  for (let i = 0; i < 500; i++) g.moveNPC(target, 1 / 60)
  assert(target.hp > 0)
  g.start('free')
  g.strike(true)
  assert.equal(g.move, 'power')
  assert(g.people[0].down > 0)
  g.hp = 0
  run(1)
  assert.equal(g.hp, 100)
  assert.equal(g.heat, 0)
})
test('Delivery with getaway and safe re-entry, money, paint, buying and repairing', () => {
  const { g, run } = setup('delivery')
  run(45, 1)
  g.board()
  run(550, 1)
  run(410)
  assert.equal(g.mode, 'free')
  assert(g.profile.best.delivery > 0)
  assert.equal(g.heat, 0)
  assert(g.profile.money >= 650)
  g.board()
  g.board()
  assert.equal(g.heat, 0)
  assert.equal(g.garage('buy', 2), false)
  assert(g.garage('buy', 1))
  assert.equal(g.own.model, 1)
  g.garage('paint', 2)
  g.start('free')
  assert.equal(g.own.paint, 2)
  g.enter(g.own)
  g.damage(72)
  g.board()
  assert(g.garage('repair', 0))
  assert.equal(g.own.hp, 100)
  const before = g.profile.money
  g.garage('buy', 1)
  assert.equal(g.profile.money, before)
  g.enter(g.own)
  g.damage(120)
  assert.equal(g.ride.hp, 0)
  assert(g.heat > 0)
  assert(!g.garage('repair', 0))
})
test('Three opponents, victory and clean return from the arena', () => {
  const { g, run } = setup('fight')
  run(181)
  for (let i = 0; i < 25 && g.mode === 'fight'; i++) {
    g.strike()
    run(20)
  }
  assert(g.profile.best.fight > 0)
  assert.equal(g.mode, 'free')
  assert.equal(g.x, 0)
  assert.equal(g.z, 50)
  assert.equal(g.countdown, 0)
})
test('Five-star pursuit, blockade and escape via a drift turn', () => {
  const { g, run } = setup('escape')
  assert.equal(g.heat, 5)
  assert(g.roadblock)
  assert.equal(g.cars.filter((v) => v.owner === 'pursuit').length, 4)
  run(200, 1)
  run(34, 1, 1, true)
  run(285, 1)
  run(760)
  assert(g.profile.best.escape >= 10)
  assert.equal(g.mode, 'free')
  assert.equal(g.heat, 0)
})
test('Coast lap with ten gates reached by steering the car', () => {
  const { g, run } = setup('race')
  run(175, 1)
  assert.equal(g.ride.speed, 0)
  for (let i = 0; i < 4800 && g.mode === 'race'; i++) {
    const t = g.target,
      d = distance(t, g)
    const a = Math.atan2(g.x - t.x, g.z - t.z) - g.yaw
    const turn = Math.atan2(Math.sin(a), Math.cos(a))
    const side = Math.abs(turn) < 0.02 ? 0 : Math.sign(-turn)
    const forward = Math.abs(turn) > 0.4 || d < 27 ? (g.ride.speed < 9 ? 1 : 0) : 1
    run(1, forward, side)
  }
  assert(g.profile.best.race > 0)
})
test('Timed drift, score, reward and keeping a higher record', () => {
  const { g, run } = setup('drift')
  run(3790, 1, 1, true)
  const best = g.profile.best.drift
  assert(best > 100)
  assert.equal(g.profile.money, 550)
  g.start('drift')
  run(3790)
  assert.equal(g.profile.best.drift, best)
  assert.equal(g.profile.money, 550)
})
