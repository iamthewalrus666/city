// World coordinates are metres. Yaw 0 looks north (-Z).
const { sin, cos, min, max, hypot, abs, PI, round, atan2 } = Math
export type Point = { x: number; z: number }
export type Block = Point & { r: number; h: number }
export const height = (z: number) => max(0, z - 150) * 0.27
export const distance = (a: Point, b: Point) => hypot(a.x - b.x, a.z - b.z)
export const point = (x: number, z: number) => ({ x, z })
export const driftCenter = point(150, 100),
  arena = point(-25, -25),
  port = point(0, -240)
export const raceStart = point(-200, -250)
export const route = [
  [-100, -250],
  [0, -250],
  [100, -250],
  [200, -250],
  [200, -200],
  [100, -200],
  [0, -200],
  [-100, -200],
  [-200, -200],
  [-200, -250],
].map(([x, z]) => point(x, z))
export const jobs = {
  free: '自由探索',
  delivery: '港への疾走',
  fight: '路上ファイト',
  escape: '星5からの逃走',
  race: '海岸タイムアタック',
  drift: 'ドリフト広場',
}
export type Mode = keyof typeof jobs
export const models = [
  { name: 'アズール GT', cost: 0, accel: 19, top: 36, turn: 1.62 },
  { name: 'ルーチェ S', cost: 600, accel: 16, top: 31, turn: 1.96 },
  { name: 'ヴェント RS', cost: 1200, accel: 24, top: 44, turn: 1.74 },
]
export const colors = [0x185af6, 0xe62740, 0x19b9a0, 0xffb218, 0xf3f3ff, 0x492282]
export const fresh = () => ({
  version: 1,
  money: 300,
  owned: [0],
  selected: 0,
  paints: [0, 4, 3],
  best: {} as Partial<Record<Mode, number>>,
  audio: true,
})
export type Profile = ReturnType<typeof fresh>
export const slot = 'astra.v2'
// Sanitise every field; pre-version saves (no `version`) are migrated by
// cleaning rather than discarded.
export function loadProfile(): Profile {
  const base = fresh()
  try {
    const data = JSON.parse(localStorage.getItem(slot) || 'null')
    if (!data || typeof data !== 'object') return base
    const index = (v: unknown, n: number) =>
      typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < n ? v : undefined
    const owned: number[] = []
    if (Array.isArray(data.owned))
      for (const v of data.owned) {
        const i = index(v, models.length)
        if (i !== undefined && !owned.includes(i)) owned.push(i)
      }
    if (!owned.length) owned.push(0)
    const selected = index(data.selected, models.length)
    const best: Partial<Record<Mode, number>> = {}
    if (data.best && typeof data.best === 'object')
      for (const job of Object.keys(jobs) as Mode[]) {
        const v = data.best[job]
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) best[job] = v
      }
    return {
      version: 1,
      money:
        typeof data.money === 'number' && Number.isFinite(data.money)
          ? Math.max(0, Math.min(9999999, Math.trunc(data.money)))
          : base.money,
      owned,
      selected: selected !== undefined && owned.includes(selected) ? selected : owned[0],
      paints: models.map(
        (_, i) => index(Array.isArray(data.paints) ? data.paints[i] : undefined, colors.length) ?? base.paints[i],
      ),
      best,
      audio: typeof data.audio === 'boolean' ? data.audio : base.audio,
    }
  } catch {}
  return base
}
export function saveProfile(profile: Profile) {
  try {
    localStorage.setItem(slot, JSON.stringify(profile))
    return true
  } catch {
    return false
  }
}
export const recordText = (job: Mode, value?: number) =>
  typeof value !== 'number' || !Number.isFinite(value) || value < 0
    ? '未記録'
    : job === 'drift'
      ? value + ' pt'
      : value.toFixed(2) + ' 秒'
export type Control = { forward: number; side: number; drift: boolean }
const clamp = (a: number, l: number, h: number) => max(l, min(h, a))
const street = (v: number) => clamp(round(v / 50) * 50, -250, 250)
export class Actor {
  x = 0
  z = 0
  y = 0
  yaw = 0
  hp = 100
  maxHp = 100
  run = 0
  hit = 0
  down = 0
  swing = 0
  rest = 0
  timer = 0
  vx = 0
  vz = 0
  call = 0
  role = 'civil'
  kind = 0
  state = 'walk'
  squad = -1
  constructor(x: number, z: number, role: string, kind: number) {
    Object.assign(this, { x, z, y: height(z), role, kind })
    this.hp = this.maxHp = role === 'elite' ? 155 : role === 'civil' ? 75 : 100
  }
}
export class Car {
  x = 0
  z = 0
  yaw = 0
  speed = 0
  hp = 100
  model = 0
  paint = 0
  owner = 'street'
  driver = true
  stolen = false
  direction = 0
  cooldown = 0
  door = 0
  horn = 0
  police = false
  constructor(x: number, z: number, model: number, paint: number, owner: string) {
    Object.assign(this, { x, z, model, paint, owner })
    this.police = owner === 'patrol' || owner === 'pursuit'
    this.driver = owner !== 'own'
  }
}
export class Game {
  profile: Profile
  blocks: Block[]
  time = 0
  mode: Mode = 'free'
  elapsed = 0
  countdown = 0
  checkpoint = 0
  points = 0
  chain = 0
  combo = 0
  nextCombo = 0
  x = 0
  z = 50
  y = 0
  yaw = 0
  facing = 0
  heading = 0
  hp = 100
  vy = 0
  glide = false
  moving = 0
  invulnerable = 0
  ride: Car | null = null
  grab: Car | null = null
  grabTime = 0
  exitPoint = point(0, 0)
  reachFrom = point(0, 0)
  sword = false
  attack = 0
  move = ''
  cool = 0
  dodge = 0
  dodgeYaw = 0
  recovery = 0
  impact = 0
  heat = 0
  escape = 0
  detected = false
  peak = 0
  crimeDelay = 0
  roadblock: Point | null = null
  cars: Car[] = []
  people: Actor[] = []
  own!: Car
  red!: Car
  notice = ''
  noticeTime = 0
  flash = 0
  hitAt = point(0, 0)
  hitLevel = 0
  skid = false
  beep: (freq: number, len?: number) => void = () => {}
  onSave: () => void = () => {}
  constructor(profile: Profile, blocks: Block[] = [], mode: Mode = 'free') {
    this.profile = profile
    this.blocks = blocks
    this.populate(mode)
  }
  say(text: string, d = 2.2) {
    this.notice = text
    this.noticeTime = d
  }
  get solo() {
    return this.mode === 'race' || this.mode === 'drift' || this.mode === 'fight'
  }
  get busy() {
    return !!this.grab || this.countdown > 0
  }
  get target(): Point | null {
    switch (this.mode) {
      case 'race':
        return route[this.checkpoint]
      case 'drift':
        return driftCenter
      case 'fight':
        return this.people.find((n) => n.role === 'fighter' && n.hp > 0) ?? null
      case 'delivery':
        return this.ride === this.red ? port : this.red
      default:
        return null
    }
  }
  start(mode: Mode) {
    const { profile, blocks, beep, onSave, time } = this
    // Reset transient world state in place. The renderer and input listeners stay alive.
    Object.assign(this, new Game(profile, blocks, mode), { beep, onSave, time })
  }
  private populate(mode: Mode) {
    const { profile } = this
    this.mode = mode
    this.own = new Car(-3, 45, profile.selected, profile.paints[profile.selected], 'own')
    this.red = new Car(2, 42, 0, 1, 'delivery')
    if (mode === 'race' || mode === 'drift' || mode === 'escape') {
      const pos = mode === 'race' ? raceStart : mode === 'drift' ? driftCenter : point(0, 100)
      this.own.x = pos.x
      this.own.z = pos.z
      this.own.yaw = mode === 'race' ? -PI / 2 : 0
      this.enter(this.own)
      if (mode !== 'escape') this.countdown = 3
    }
    if (mode === 'fight') {
      this.x = arena.x
      this.z = arena.z + 5
      for (let i = 0; i < 3; i++) {
        const a = new Actor(
          this.x + (i === 0 ? 1.25 : i === 1 ? -5 : 5),
          this.z - (i === 0 ? 2 : 7),
          'fighter',
          i,
        )
        a.state = 'fight'
        a.rest = i * 1.4 + 0.8
        this.people.push(a)
      }
      this.countdown = 3
      return
    }
    this.cars.push(this.own)
    if (this.solo) return
    this.cars.push(this.red, new Car(6, 14, 1, 4, 'patrol'))
    for (let i = -4; i <= 4; i++) {
      const dir = i % 2 === 0 ? 1 : -1
      const c = new Car(
        i * 50 - 3 * dir,
        i * 31 - 12,
        i % 2 === 0 ? 1 : 2,
        abs(i + 2) % colors.length,
        'street',
      )
      c.direction = dir
      c.yaw = dir > 0 ? PI : 0
      this.cars.push(c)
    }
    // Residents walk in pairs. The harbour, market and alley crews react differently.
    for (let i = 0; i < 40; i++) {
      const x = i < 2 ? 1.05 + i * 3 : ((Math.floor(i / 2) % 7) - 3) * 50 + (i % 2 === 0 ? 5 : 6)
      const z = i < 2 ? 47.85 - i * 3 : Math.floor(i / 2) * 23 - 245 + (i % 2) * 2
      const n = new Actor(x, z, 'civil', i < 2 ? 2 : z < -135 ? 1 : abs(x) < 60 ? i % 3 : 2)
      n.squad = Math.floor(i / 2)
      n.rest = i < 2 ? 14 : 0
      this.people.push(n)
    }
    if (mode === 'escape') {
      this.red.x = 53
      this.alarm(5)
    }
  }
  finish(score: number, reward: number) {
    const job = this.mode,
      best = this.profile.best[job]
    const record = best === undefined || (job === 'drift' ? score > best : score < best)
    if (record) this.profile.best[job] = score
    this.profile.money += reward
    this.onSave()
    const text = (record ? '新記録！' : '達成！') + ' ' + recordText(job, score) + '　+' + reward + ' G'
    if (job === 'fight' || job === 'race' || job === 'drift') this.start('free')
    else this.mode = 'free'
    this.say(text, 4)
    this.beep(1040, 0.65)
  }
  clear(x: number, z: number, y: number, r: number) {
    return (
      abs(x) < 254 &&
      abs(z) < 254 &&
      !this.blocks.some((b) => abs(b.x - x) < b.r + r && abs(b.z - z) < b.r + r && y < b.h)
    )
  }
  // Test sight lines against building footprints, including corners.
  visible(a: Point, b: Point) {
    const count = Math.ceil(distance(a, b) / 2)
    for (let i = 1; i < count; i++) {
      const x = a.x + ((b.x - a.x) * i) / count,
        z = a.z + ((b.z - a.z) * i) / count
      if (!this.clear(x, z, height(z), 0.15)) return false
    }
    return true
  }
  near() {
    let found: Car | null = null,
      d = 4.4
    for (const c of this.cars) {
      const r = distance(c, this)
      if (r < d && abs(c.speed) < 5 && abs(this.y - height(c.z)) < 2 && this.visible(this, c)) {
        found = c
        d = r
      }
    }
    return found
  }
  label(c: Car) {
    return c.hp <= 0 ? '故障中' : c.owner === 'own' || c.stolen ? '乗る' : c.police ? '奪う ★' : '奪う'
  }
  sideOf(c: Car) {
    for (const [dx, dz] of [
      [-2, 0],
      [2, 0],
      [0, 3],
      [0, -3],
    ]) {
      const x = c.x + dx * cos(c.yaw) + dz * sin(c.yaw),
        z = c.z - dx * sin(c.yaw) + dz * cos(c.yaw)
      if (this.clear(x, z, height(z), 0.4)) return point(x, z)
    }
  }
  board() {
    if (this.busy || this.solo) return
    if (this.ride) {
      const exit = this.sideOf(this.ride)
      if (!exit) {
        this.say('降りる場所がない')
        return
      }
      this.ride.speed = 0
      this.ride.door = 0.5
      this.ride = null
      this.facing = this.yaw
      this.x = exit.x
      this.z = exit.z
      this.y = height(this.z)
      this.skid = false
      return
    }
    const c = this.near()
    if (!c) return
    if (c.hp <= 0) {
      this.say('故障中　別の車を探そう')
      return
    }
    if (!c.driver) {
      this.enter(c)
      return
    }
    const side = this.sideOf(c)
    if (!side) return
    this.grab = c
    this.grabTime = 0.85
    this.exitPoint = side
    c.speed = 0
    c.direction = 0
    this.reachFrom = point(this.x, this.z)
    this.vy = 0
    this.glide = false
    this.facing = atan2(this.x - c.x, this.z - c.z)
    this.beep(170)
    this.say('車を奪取中', 0.85)
  }
  enter(c: Car) {
    this.ride = c
    this.yaw = this.heading = c.yaw
    this.x = c.x
    this.z = c.z
    this.y = height(this.z)
    this.vy = this.dodge = this.attack = 0
    this.glide = false
  }
  steal(dt: number) {
    const c = this.grab!
    this.grabTime -= dt
    const f = min(1, (0.85 - this.grabTime) * 4)
    c.door = f
    if (this.grabTime > 0.32) {
      this.x = this.reachFrom.x + (this.exitPoint.x - this.reachFrom.x) * f
      this.z = this.reachFrom.z + (this.exitPoint.z - this.reachFrom.z) * f
      this.y = height(this.z)
      this.facing = atan2(this.x - c.x, this.z - c.z)
    }
    if (this.grabTime < 0.58 && c.driver) {
      c.driver = false
      const n = new Actor(
        (this.exitPoint.x + c.x) / 2,
        (this.exitPoint.z + c.z) / 2,
        c.police ? 'knight' : 'civil',
        c.police ? 2 : this.cars.indexOf(c) % 3,
      )
      n.hit = 0.5
      n.rest = 1.2
      n.vx = (n.x - c.x) * 10
      n.vz = (n.z - c.z) * 10
      this.people.push(n)
      this.react(n)
      this.witness(n)
      this.beep(95)
    }
    if (this.grabTime < 0.32) {
      this.x += (c.x - this.x) * dt * 9
      this.z += (c.z - this.z) * dt * 9
    }
    if (this.grabTime <= 0) {
      this.grab = null
      c.door = 0.35
      c.stolen = true
      this.enter(c)
      this.alarm(c.police ? 3 : 2)
      if (c === this.red && this.mode === 'free') {
        this.mode = 'delivery'
        this.elapsed = 0
      }
      this.say(c.police ? '騎士団車を奪取！' : '車を奪取！　追跡を振り切れ')
    }
  }
  react(n: Actor) {
    n.timer = 9
    if (n.kind === 2 || n.role !== 'civil') n.state = 'fight'
    else if (n.kind === 1) {
      n.state = 'call'
      n.call = 1.5
    } else n.state = 'flee'
  }
  witness(target: Actor) {
    for (const n of this.people) {
      if (
        n === target ||
        n.hp <= 0 ||
        n.role !== 'civil' ||
        n.state !== 'walk' ||
        distance(n, this) > 18 ||
        !this.visible(n, this)
      )
        continue
      if (n.squad >= 0 && n.squad === target.squad && target.state === 'fight') {
        n.state = 'fight'
        n.timer = 10
      } else {
        n.state = n.kind === 1 ? 'call' : 'flee'
        n.call = 1.4
        n.timer = 6
      }
    }
  }
  alarm(amount = 1) {
    if (this.solo) return
    this.heat = min(5, this.heat + amount)
    this.peak = max(this.peak, this.heat)
    this.escape = 0
    this.beep(205)
    const guards = this.people.filter((n) => n.role === 'knight' || n.role === 'elite').length
    const base = point(street(this.x), street(this.z))
    for (let i = guards; i < (this.heat >= 5 ? 4 : this.heat >= 3 ? 2 : 1); i++) {
      const side = this.z > 230 ? -1 : 1
      const x = this.x + (i % 2) * 2,
        z = this.z + (9 + i * 4) * side
      const ok = this.clear(x, z, height(z), 0.6)
      const n = new Actor(ok ? x : base.x, ok ? z : base.z, this.heat === 5 ? 'elite' : 'knight', 2)
      n.state = 'fight'
      this.people.push(n)
    }
    const fleet = this.cars.filter((c) => c.owner === 'pursuit' && !c.stolen && c.hp > 0).length
    for (let i = fleet; i < this.heat - 1; i++) {
      const a = i % 2 === 0 ? 1 : -1,
        delta = 27 + i * 7
      const eastWest = abs(sin(this.yaw)) > 0.7
      const x = eastWest ? clamp(this.x + Math.sign(sin(this.yaw)) * delta, -251, 251) : base.x + 2 * a
      const z = eastWest ? base.z + 2 * a : clamp(this.z + Math.sign(cos(this.yaw)) * delta, -251, 251)
      const c = new Car(x, z, this.heat >= 4 ? 2 : 0, 4, 'pursuit')
      this.cars.push(c)
    }
    if (this.heat >= 4 && !this.roadblock) {
      const x = street(this.x - sin(this.yaw) * 70),
        z = street(this.z - cos(this.yaw) * 70)
      this.roadblock = point(x, z)
    }
  }
  evade() {
    const prize = this.peak * 40
    this.heat = this.escape = this.peak = 0
    this.roadblock = null
    this.beep(750)
    this.people = this.people.filter((n) => n.role === 'civil')
    this.cars = this.cars.filter((c) => c.owner !== 'pursuit' || c.stolen || c === this.grab)
    if (this.mode === 'escape') this.finish(this.elapsed, 500)
    else {
      this.profile.money += prize
      this.onSave()
      this.say('逃走成功　+' + prize + ' G')
    }
  }
  hit(n: Actor, power: number, force: number) {
    const dx = n.x - this.x,
      dz = n.z - this.z,
      d = max(0.1, hypot(dx, dz))
    n.hp = max(0, n.hp - power)
    n.hit = 0.3
    n.vx = (dx / d) * force
    n.vz = (dz / d) * force
    n.swing = 0
    n.rest = 0.55
    this.impact = 0.14
    this.hitAt = point(n.x, n.z)
    this.hitLevel = n.y + 1.25
    this.beep(force > 10 ? 70 : 110, 0.15)
    if (!this.solo) {
      if (n.state === 'walk') this.react(n)
      this.witness(n)
      if (this.crimeDelay <= 0) {
        this.alarm(n.role === 'civil' ? 1 : 2)
        this.crimeDelay = 0.75
      } else this.escape = 0
    }
    if (!n.hp) {
      n.down = 8
      n.state = 'down'
      n.call = 0
    } else if (force >= 12) n.down = 1.15
  }
  strike(heavy = false) {
    if (this.busy || this.ride || this.attack > 0.075 || this.dodge > 0) return
    this.combo = heavy || this.sword ? 0 : this.nextCombo > 0 ? (this.combo % 4) + 1 : 1
    this.nextCombo = 0.92
    this.attack = heavy ? 0.48 : 0.3
    this.move = this.sword
      ? 'blade'
      : heavy
        ? 'power'
        : this.combo === 4
          ? 'kick'
          : this.combo % 2
            ? 'left'
            : 'right'
    this.beep(heavy ? 132 : 290, 0.085)
    let closest: Actor | undefined,
      range = this.sword ? 3.4 : this.move === 'kick' ? 3.1 : 2.75
    for (const n of this.people) {
      const d = distance(this, n)
      if (n.hp > 0 && d < range && abs(this.y - n.y) < 2 && this.visible(this, n)) {
        range = d
        closest = n
      }
    }
    if (!closest) return
    this.facing = atan2(this.x - closest.x, this.z - closest.z)
    const smash = heavy || this.move === 'kick'
    this.hit(closest, this.sword ? 48 : smash ? 54 : 22, smash ? 15 : 0.8)
  }
  magic() {
    if (this.ride || this.busy || this.cool > 0) return
    this.cool = 4
    this.vy = 24
    this.beep(820)
    for (const n of this.people)
      if (n.hp > 0 && distance(n, this) < 9 && abs(this.y - n.y) < 6 && this.visible(this, n))
        this.hit(n, 35, 22)
  }
  jump() {
    if (this.ride || this.busy) return
    if (this.vy === 0 && !this.glide) {
      this.vy = 9
      this.beep(420)
    } else this.glide = !this.glide
  }
  roll(side: number, forward: number) {
    if (this.busy || this.ride || this.recovery > 0 || this.vy !== 0) return
    this.dodge = 0.31
    this.invulnerable = 0.42
    this.recovery = 0.9
    this.dodgeYaw = this.yaw + atan2(-side, forward || (!side ? -1 : 0))
    this.beep(360, 0.1)
  }
  hurt(amount: number) {
    if (this.invulnerable > 0 || this.busy) return
    this.hp -= amount
    this.flash = 0.23
    this.invulnerable = 0.65
    this.beep(72)
  }
  moveNPC(n: Actor, dt: number) {
    n.hit -= dt
    n.swing -= dt
    n.rest -= dt
    n.timer -= dt
    n.run = 0
    const move = (dx: number, dz: number) => {
      if (this.clear(n.x + dx, n.z, n.y, 0.32)) n.x += dx
      if (this.clear(n.x, n.z + dz, n.y, 0.32)) n.z += dz
      n.y = height(n.z)
    }
    if (abs(n.vx) + abs(n.vz) > 0.1) {
      move(n.vx * dt, n.vz * dt)
      n.vx *= 1 - 5 * dt
      n.vz *= 1 - 5 * dt
    }
    if (n.down > 0) {
      n.down -= dt
      if (n.down <= 0 && n.hp <= 0 && n.role !== 'fighter') {
        n.hp = n.maxHp
        n.state = n.role === 'civil' ? 'flee' : 'fight'
        n.timer = 5
      }
      return
    }
    if (n.hp <= 0 || n.hit > 0) return
    if (n.timer < 0 && n.role === 'civil') n.state = 'walk'
    const d = distance(n, this)
    if (n.state === 'call') {
      n.call -= dt
      if (n.call <= 0) {
        n.state = 'flee'
        this.alarm()
        this.say('目撃者が通報！')
      }
      return
    }
    if (n.state === 'walk') {
      if (n.rest > 0) return
      n.run = 1.25
      n.yaw = 0
      if (n.z < -249) {
        n.x = street(n.x) + 5
        n.z = 249
      }
      move(0, -dt * n.run)
      return
    }
    if (n.role === 'fighter' && n.rest > 0.85) return
    const flee = n.state === 'flee'
    if (flee && d > 22) return
    n.yaw = atan2(n.x - this.x, n.z - this.z) + (flee ? PI : 0)
    if (!flee && d < (this.ride ? 2.8 : 1.6) && abs(this.y - n.y) < 2.5) {
      if (n.rest <= 0 && this.visible(n, this)) {
        n.swing = 0.33
        n.rest = n.role === 'elite' ? 0.8 : 1.35
        this.hurt(n.role === 'elite' ? 18 : 10)
      }
      return
    }
    n.run = flee ? 5 : n.role === 'elite' ? 10 : n.role === 'knight' ? 7 : 3.3
    move(-sin(n.yaw) * n.run * dt, -cos(n.yaw) * n.run * dt)
  }
  // Patrols use the street grid around corners, then close directly within sight.
  pursue(c: Car, dt: number, seen: boolean) {
    const d = distance(c, this)
    if (!seen && d > 48) {
      c.speed = 0
      return
    }
    if (d < 3.7) {
      c.speed = 0
      if (this.ride && c.cooldown <= 0) {
        this.damage(9)
        this.ride.speed *= 0.78
        c.cooldown = 2
        this.hurt(6)
      }
      return
    }
    let target: Point = this
    if (!seen) {
      const x = street(c.x),
        z = street(c.z),
        tx = street(this.x),
        tz = street(this.z)
      const dx = abs(c.x - x),
        dz = abs(c.z - z)
      if (dx < 1.2 && dz < 1.2) target = abs(tx - x) > abs(tz - z) ? point(tx, z) : point(x, tz)
      else if (dx < dz) target = point(x, abs(tz - c.z) > 1 ? tz : z)
      else target = point(abs(tx - c.x) > 1 ? tx : x, z)
    }
    c.yaw = atan2(c.x - target.x, c.z - target.z)
    c.speed = min(c.speed + dt * 13, this.ride ? 17 + this.heat * 3 : 10, d * 2)
    const x = c.x - sin(c.yaw) * c.speed * dt,
      z = c.z - cos(c.yaw) * c.speed * dt
    if (this.clear(x, z, height(z), 1.25)) {
      c.x = x
      c.z = z
    } else c.speed = 0
  }
  traffic(dt: number) {
    let seen = false
    for (const c of this.cars) {
      c.door = max(0, c.door - dt * 2)
      c.cooldown -= dt
      c.horn -= dt
      if (c === this.ride || c === this.grab || c.hp <= 0 || !c.driver) continue
      const d = distance(c, this)
      if (c.owner === 'pursuit') {
        const sight = d < 48 && this.visible(c, this)
        if (sight) seen = true
        this.pursue(c, dt, sight)
      } else if (c.direction) {
        const signal = street(c.z + c.direction * 8)
        const waiting =
          abs(signal - c.z - c.direction * 8) < 1.3 && (this.time + abs(signal) / 50) % 10 < 3.5
        const blocked =
          d < 7 &&
          abs(c.x - this.x) < 2.2 &&
          (this.z - c.z) * c.direction > 0 &&
          this.y - height(c.z) < 2
        if (blocked && c.horn <= 0) {
          this.beep(335, 0.35)
          c.horn = 3
        }
        c.speed = waiting || blocked ? 0 : min(9, c.speed + dt * 6)
        c.z += c.direction * c.speed * dt
        if (abs(c.z) > 252) c.z = -251 * c.direction
      }
    }
    for (const n of this.people) {
      this.moveNPC(n, dt)
      if (
        n.hp > 0 &&
        n.down <= 0 &&
        (n.role === 'elite' || n.role === 'knight') &&
        distance(n, this) < 32 &&
        this.visible(n, this)
      )
        seen = true
    }
    if (!this.heat) return
    this.detected = seen
    this.escape = seen ? 0 : this.escape + dt
    if (this.escape >= 10) this.evade()
  }
  damage(amount: number) {
    if (!this.ride || !this.ride.hp || this.solo) return
    this.ride.hp = max(0, this.ride.hp - amount)
    this.impact = 0.13
    this.beep(80)
    if (!this.ride.hp) {
      this.ride.speed = 0
      this.alarm()
      if (this.ride === this.red && this.mode === 'delivery') {
        this.mode = 'free'
        this.say('納車失敗　メニューから再挑戦', 4)
      } else this.say('車が故障！　降りて乗り換えよう', 4)
    }
  }
  drive(dt: number, { forward, side, drift }: Control) {
    const c = this.ride!,
      m = models[c.model]
    if (!c.hp) {
      this.skid = false
      return
    }
    const braking = forward * c.speed < 0
    c.speed = clamp(
      c.speed + dt * (forward * m.accel * (braking ? 2.1 : 1) - c.speed * (forward ? 0.2 : 1.45)),
      -13,
      m.top,
    )
    this.skid = drift && abs(c.speed) > 6 && abs(side) > 0.15
    this.yaw -= side * dt * m.turn * (drift ? 1.72 : 1) * clamp(c.speed / 5, -1, 1)
    this.heading += (this.yaw - this.heading) * min(1, dt * (drift ? 3 : 14))
    const x = this.x - sin(this.heading) * c.speed * dt,
      z = this.z - cos(this.heading) * c.speed * dt
    let crash = !this.clear(x, z, this.y, 1.7)
    const barrier = this.roadblock
    if (barrier && abs(barrier.x - x) < 5 && abs(barrier.z - z) < 1.6) {
      if (abs(c.speed) > 12) {
        this.damage(18)
        c.speed *= 0.65
        this.alarm()
        this.roadblock = null
      } else crash = true
    }
    for (const other of this.cars) {
      if (
        c === other ||
        distance(other, { x, z }) >= 3.35 ||
        distance(other, { x, z }) >= distance(other, this)
      )
        continue
      crash = true
      if (abs(c.speed) > 9 && c.cooldown <= 0) {
        other.hp = max(0, other.hp - 40)
        other.speed = 0
        if (!other.hp) {
          this.alarm()
          this.say('車両破壊！')
        }
      }
    }
    if (crash) {
      if (c.cooldown <= 0 && abs(c.speed) > 6) {
        this.damage(round(abs(c.speed) * 0.74))
        c.cooldown = 0.6
      }
      c.speed *= -0.25
      this.chain = 0
    } else {
      this.x = c.x = x
      this.z = c.z = z
      this.y = height(z)
    }
    c.yaw = this.yaw
    if (abs(c.speed) > 7)
      for (const n of this.people) {
        if (n.hp > 0 && n.down <= 0 && distance(n, this) < 1.85) this.hit(n, 55, 18)
      }
    if (this.mode === 'drift') {
      if (distance(this, driftCenter) > 42 || !this.skid || crash) this.chain = 0
      else {
        this.chain += dt
        this.points += abs(c.speed) * abs(sin(this.yaw - this.heading)) * dt * 8 * this.multiplier
      }
    }
  }
  get multiplier() {
    return min(5, 1 + Math.floor(this.chain / 2))
  }
  walk(dt: number, { forward, side }: Control) {
    const speed = (this.glide ? 18 : 8) / max(1, hypot(forward, side))
    let dx = (side * cos(this.yaw) - forward * sin(this.yaw)) * speed,
      dz = -(forward * cos(this.yaw) + side * sin(this.yaw)) * speed
    if (this.dodge > 0) {
      dx = -sin(this.dodgeYaw) * 15
      dz = -cos(this.dodgeYaw) * 15
    }
    this.moving = hypot(dx, dz)
    if (this.attack <= 0) this.facing = this.moving > 0.1 ? atan2(-dx, -dz) : this.yaw
    if (this.attack > 0.16 && this.impact > 0 && this.moving < 0.5) {
      dx = -sin(this.facing) * 3
      dz = -cos(this.facing) * 3
    }
    const open = (x: number, z: number) =>
      this.clear(x, z, this.y, 0.45) &&
      !this.cars.some((c) => {
        if (this.y - height(c.z) > 1.5) return false
        const xx = x - c.x,
          zz = z - c.z
        return (
          abs(xx * cos(c.yaw) - zz * sin(c.yaw)) < 1.4 &&
          abs(xx * sin(c.yaw) + zz * cos(c.yaw)) < 2.6 &&
          hypot(xx, zz) < distance(this, c)
        )
      })
    if (open(this.x + dx * dt, this.z)) this.x += dx * dt
    if (open(this.x, this.z + dz * dt)) this.z += dz * dt
    this.vy -= 20 * dt
    if (this.glide) this.vy = max(-2.3, this.vy)
    this.y += this.vy * dt
    let ground = height(this.z)
    for (const b of this.blocks)
      if (abs(this.x - b.x) < b.r + 0.45 && abs(this.z - b.z) < b.r + 0.45) ground = max(ground, b.h)
    if (this.y <= ground) {
      this.y = ground
      this.vy = 0
      this.glide = false
    }
  }
  step(dt: number, input: Control) {
    this.time += dt
    this.noticeTime -= dt
    if (this.countdown > 0) {
      this.countdown = max(0, this.countdown - dt)
      return
    }
    this.elapsed += dt
    this.cool -= dt
    this.attack -= dt
    this.nextCombo -= dt
    this.dodge -= dt
    this.recovery -= dt
    this.invulnerable -= dt
    this.crimeDelay -= dt
    this.flash -= dt
    this.impact -= dt
    if (this.grab) this.steal(dt)
    else if (this.ride) this.drive(dt, input)
    else this.walk(dt, input)
    this.traffic(dt)
    if (this.hp <= 0) {
      this.start('free')
      this.say('広場で復帰しました', 3)
      return
    }
    if (!this.heat && this.mode === 'free') this.hp = min(100, this.hp + dt)
    if (this.mode === 'delivery' && this.red.hp <= 0) {
      // Whoever wrecked the red car, the delivery cannot soft-lock.
      this.mode = 'free'
      this.say('納車失敗　メニューから再挑戦', 4)
    } else if (
      this.mode === 'delivery' &&
      this.ride === this.red &&
      !this.heat &&
      distance(this, port) < 7
    ) {
      this.finish(this.elapsed, 350)
    } else if (this.mode === 'fight' && this.people.every((n) => n.hp <= 0)) {
      this.finish(this.elapsed, 250)
    } else if (this.mode === 'race' && distance(this, route[this.checkpoint]) < 8) {
      this.checkpoint++
      this.beep(620)
      if (this.checkpoint === route.length) this.finish(this.elapsed, 400)
    } else if (this.mode === 'drift' && this.elapsed >= 60)
      this.finish(Math.floor(this.points), this.points >= 100 ? 250 : 0)
  }
  garage(action: string, value: number) {
    if (this.heat || this.mode !== 'free' || this.grab) return false
    const p = this.profile,
      c = this.own
    if (action === 'buy') {
      if (!models[value]) return false
      if (!p.owned.includes(value)) {
        if (p.money < models[value].cost) return false
        p.money -= models[value].cost
        p.owned.push(value)
      }
      // Switching cars keeps the damage; repair is the only way back to 100.
      c.model = p.selected = value
      c.paint = p.paints[value]
    } else if (action === 'paint') {
      if (!colors[value]) return false
      c.paint = p.paints[p.selected] = value
    } else if (action === 'repair') {
      if (c.hp === 100) return false
      p.money -= min(50, max(0, p.money))
      c.hp = 100
    } else return false
    this.onSave()
    return true
  }
}
