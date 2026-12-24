// Regression tests for the 2026-12-25 economy/save review fixes.
import assert from 'node:assert/strict'
import { Station } from './station.ts'
import { Race, courses } from './station-race.ts'
import { Ledger, saveKey, photoKey, backupKey } from './station-save.ts'
import { scenes, printReward } from './station-scenes.ts'
import { Game, fresh, loadProfile, recordText, slot } from './game.ts'

const fakeStore = () => {
  const map = new Map()
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  }
}
// Exercise the real-localStorage path (probe/backup/photo split/storage sync).
const useRealStorage = (store) => {
  const listeners = {}
  globalThis.window = {
    localStorage: store,
    addEventListener: (name, fn) => (listeners[name] = fn),
  }
  return listeners
}

// --- 1+2. Race: slow-farm cannot out-earn gold; cancel restores stamina ---
{
  const ledger = new Ledger(fakeStore())
  const sim = new Station()
  const race = new Race(ledger)
  const course = courses[0]
  const start = course.path[0]
  const finish = (seconds) => {
    sim.player.x = start.x
    sim.player.z = start.z
    assert(race.queue(course, sim))
    assert(race.countdown(sim))
    race.tick(sim, 3.01)
    for (let i = 1; i < course.path.length; i++) {
      sim.player.x = course.path[i].x
      sim.player.z = course.path[i].z
      race.time = i === course.path.length - 1 ? seconds : seconds / 2
      race.tick(sim, 0.001)
    }
    assert.equal(race.state, 'off')
  }
  const money0 = ledger.data.money
  for (const s of [23, 22, 21, 20, 19, 18, 17, 16, 15, 14, 13, 12]) finish(s)
  const farmed = ledger.data.money - money0
  assert(farmed < 800, `slow-farm earned ${farmed}, must stay under direct gold 800`)
  assert.equal(farmed, 400 + 11 * 20)

  // Big improvement still pays the full ¥120.
  const before = ledger.data.money
  finish(5)
  assert.equal(ledger.data.money - before, 120)

  // Cancel after countdown restores pre-race stamina/exhaustion.
  sim.player.x = start.x
  sim.player.z = start.z
  sim.stamina = 5
  sim.exhausted = true
  assert(race.queue(course, sim))
  assert(race.countdown(sim))
  assert.equal(sim.stamina, 100)
  race.cancel()
  assert.equal(sim.stamina, 5)
  assert.equal(sim.exhausted, true)
}

// --- 3. Multi-tab: external write is merged, not clobbered ---
{
  const store = fakeStore()
  const tabA = new Ledger(store)
  const tabB = new Ledger(store)
  tabA.credit(240)
  assert.equal(JSON.parse(store.map.get(saveKey)).money, 890)
  tabB.credit(100) // B's stale ledger must merge A's earnings, not erase them
  assert.equal(tabB.data.money, 990)
  assert.equal(JSON.parse(store.map.get(saveKey)).money, 990)
  // Storage-event sync folds external state in place.
  tabA.credit(10)
  tabB.syncFromStorage()
  assert.equal(tabB.data.money, 1000)
}

// --- 4+5+7. Real storage: probe, corrupt backup, photo split ---
{
  const store = fakeStore()
  store.map.set(saveKey, '{corrupt')
  useRealStorage(store)
  const ledger = new Ledger()
  assert.equal(ledger.data.money, 650)
  assert.equal(store.map.get(backupKey), '{corrupt')
  assert.equal(ledger.local, true)
  // Backup is not overwritten by a second corrupt load.
  store.map.set(saveKey, '{"version":99}')
  new Ledger()
  assert.equal(store.map.get(backupKey), '{corrupt')

  // Unwritable storage is reported immediately, not after the first reward.
  const quota = fakeStore()
  quota.setItem = () => {
    throw Error('quota')
  }
  useRealStorage(quota)
  assert.equal(new Ledger().local, false)

  // Photos split from progress; photo quota failure keeps progress saved.
  const split = fakeStore()
  useRealStorage(split)
  const book = new Ledger()
  const jpeg = 'data:image/jpeg;base64,/9j/' + 'a'.repeat(96)
  assert.equal(book.print(scenes[0], jpeg), printReward)
  assert(!JSON.parse(split.map.get(saveKey)).photos)
  assert.equal(JSON.parse(split.map.get(photoKey))[scenes[0].id], jpeg)
  assert.equal(new Ledger().data.photos[scenes[0].id], jpeg)
  const realSet = split.setItem
  split.setItem = (k, v) => {
    if (k === photoKey) throw Error('quota')
    realSet(k, v)
  }
  book.credit(50)
  assert.equal(book.local, false)
  assert.equal(JSON.parse(split.map.get(saveKey)).money, 650 + printReward + 50)

  // Legacy embedded photos migrate to the split key on first commit.
  const legacy = fakeStore()
  legacy.map.set(
    saveKey,
    JSON.stringify({ version: 1, money: 700, photos: { [scenes[0].id]: jpeg } }),
  )
  useRealStorage(legacy)
  const migrated = new Ledger()
  assert.equal(migrated.data.photos[scenes[0].id], jpeg)
  migrated.credit(1)
  assert(!JSON.parse(legacy.map.get(saveKey)).photos)
  assert.equal(JSON.parse(legacy.map.get(photoKey))[scenes[0].id], jpeg)
  delete globalThis.window
}

// --- 6. credit() cannot wipe the balance ---
{
  const ledger = new Ledger(fakeStore())
  assert.equal(ledger.credit(NaN), 0)
  assert.equal(ledger.data.money, 650)
  assert.equal(ledger.credit(Infinity), 0)
  assert.equal(ledger.data.money, 650)
  ledger.credit(-999999) // caught-fee semantics: at most down to zero
  assert.equal(ledger.data.money, 0)
  ledger.credit(100)
  assert.equal(ledger.credit(-30), -30)
  assert.equal(ledger.data.money, 70)
}

// --- 8. Classic profile sanitisation + recordText defence ---
{
  const setSave = (data) =>
    (globalThis.localStorage = { getItem: () => JSON.stringify(data), setItem() {} })
  setSave({ money: -5000, owned: [0, 0, 9, '1', 2], selected: '0', paints: [999, null, 'x'], best: { race: 'abc', drift: 120, fight: -3 }, audio: 'false' })
  const p = loadProfile()
  assert.equal(p.version, 1)
  assert.equal(p.money, 0)
  assert.deepEqual(p.owned, [0, 2])
  assert.equal(p.selected, 0)
  assert.deepEqual(p.paints, [0, 4, 3])
  assert.deepEqual(p.best, { drift: 120 })
  assert.equal(p.audio, true)
  // Pre-version save is migrated, not wiped.
  setSave({ money: 1234.9, owned: [0, 1], selected: 1, paints: [1, 2, 3], best: { race: 42.5 }, audio: false })
  const old = loadProfile()
  assert.equal(old.money, 1234)
  assert.equal(old.selected, 1)
  assert.deepEqual(old.paints, [1, 2, 3])
  assert.equal(old.best.race, 42.5)
  assert.equal(old.audio, false)
  assert.equal(recordText('race', 'abc'), '未記録')
  assert.equal(recordText('race', NaN), '未記録')
  assert.equal(recordText('race', 42.5), '42.50 秒')
  delete globalThis.localStorage
  assert.equal(slot, 'astra.v2')
}

// --- 9+10. Garage / delivery ---
{
  const profile = fresh()
  profile.owned = [0, 1]
  const g = new Game(profile, [])
  g.own.hp = 10
  assert(g.garage('buy', 1))
  assert.equal(g.own.hp, 10, 'switching cars must not repair')
  g.garage('buy', 0)
  assert.equal(g.own.hp, 10)
  profile.money = -1000
  assert(g.garage('repair', 0))
  assert.equal(profile.money, -1000, 'negative-balance repair must not mint money')
  assert.equal(g.own.hp, 100)

  const d = new Game(fresh(), [])
  d.start('delivery')
  d.red.hp = 0 // wrecked by a third party, player not riding it
  d.step(1 / 60, { forward: 0, side: 0, drift: false })
  assert.equal(d.mode, 'free', 'delivery must fail instead of soft-locking')
}

console.log('Economy/save/classic regression tests passed')
