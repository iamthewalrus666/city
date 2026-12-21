import assert from 'node:assert/strict'
import { Station, dist, pt, lower, clear, links } from './station.ts'
import { Ledger } from './station-save.ts'
import { Race, courses } from './station-race.ts'
import { Directions } from './station-routes.ts'
let json = ''
const store = {
  getItem: () => json,
  setItem: (k, v) => {
    json = v
  },
}
const ledger = new Ledger(store)
const race = new Race(ledger)
for (const course of courses) {
  for (const run of [0, 1, 2]) {
    const s = new Station()
    s.passengers = []
    const p = s.player
    assert(race.queue(course, s))
    Object.assign(p, pt(-23, -130))
    assert(!race.countdown(s))
    Object.assign(p, pt(course.path[0].x, course.path[0].z))
    assert(race.countdown(s))
    for (let i = 0; i < 180; i++) race.tick(s, 1 / 60)
    assert.equal(race.state, 'running')
    const before = ledger.data.money
    let ghost = 0
    const dt = 1 / (run === 1 ? 120 : 60)
    const move = (f, b, go = false) => {
      s.step(dt, f, b, go && run === 1)
      assert(p.stair || clear(p))
      race.tick(s, dt)
      if (race.ghost()) ghost++
    }
    if (run === 2) for (let i = 0; i < 60; i++) move(0, 0)
    for (let index = 1; index < course.path.length; index++) {
      const dest = course.path[index]
      const trip = new Directions(dest).from(p)
      assert(trip)
      for (const q of trip.points) {
        let i = 0
        while (dist(p, q) > 0.042 && ++i < 1200) {
          const d = dist(p, q)
          const fast = d > 0.2
          const k = Math.max(d, 4.3 * dt)
          move((p.z - q.z) / k, (q.x - p.x) / k, fast)
        }
        assert(dist(p, q) < 0.08, JSON.stringify([p, q]))
        if (q.passage) {
          const link = q.passage,
            down = lower(p)
          if (link.lift) {
            assert(s.transfer())
            s.camera = 0
            continue
          }
          for (let j = 0; j < 520 && (p.stair || lower(p) === down); j++)
            move(0, link.dir * (down ? 1 : -1))
          assert.notEqual(lower(p), down)
        }
      }
    }
    assert.equal(race.state, 'off')
    const best = new Ledger(store).data.races[course.id]
    assert(best)
    if (run === 1) assert(best.ms < course.gold * 1000)
    if (run) assert(ghost > 50)
    assert.equal(ledger.data.money > before, run !== 2)
    console.log(course.id, run, s.message, best.splits)
  }
}
const s = new Station()
assert(race.queue(courses[0], s) && race.countdown(s))
for (let i = 0; i < 180; i++) race.tick(s, 1 / 60)
Object.assign(s.player, courses[0].path.at(-1))
race.tick(s, 0.05)
assert.equal(race.index, 1)
s.phase = 'responding'
race.tick(s, 0.05)
assert(!race.course)
const l = links.find((l) => l.code === 'N')
s.reset()
s.passengers = []
Object.assign(s.player, l.entry)
for (let i = 0; i < 100; i++) {
  s.step(1 / 60, 0, -l.dir, true)
  if (s.player.stair) assert(!s.sprinting)
}
assert(s.player.stair)
s.reset()
s.passengers = []
Object.assign(s.player, pt(1, -26.6))
for (let i = 0; i < 360; i++) s.step(1 / 60, 0, 1, true)
assert(s.exhausted && !s.sprinting)
for (let i = 0; i < 180; i++) s.step(1 / 60, 0, 0)
assert(!s.exhausted)
assert.equal(Object.keys(new Ledger(store).data.races).length, 3)
console.log('Race order, interrupted race, saved ghosts, three speeds, stamina, stairs passed')
