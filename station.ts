// Station coordinates are in game metres, north is -z, east +x.
export type Pos = { x: number; z: number }
export type Person = Pos & {
  yaw: number
  walk: number
  role: 'walk' | 'seat' | 'lean' | 'staff' | 'police'
  phone: boolean
  hit: number
  goal: Pos
  home: Pos
  wait: number
}
export type Rect = Pos & { w: number; d: number }
export const pt = (x: number, z: number) => ({ x, z })
export const dist = (a: Pos, b: Pos) => Math.hypot(a.x - b.x, a.z - b.z)
export const rect = (x: number, z: number, w: number, d: number): Rect => ({ x, z, w, d })
const { abs, min, max, cos, sin, atan2, round } = Math
export const spawn = pt(0, 6.25)
export const defaultPitch = 0.115
export const gates = [
  { name: '北改札口', en: 'North', x: 0, z: -19, axis: 'z', sign: -1, lanes: 5 },
  { name: '南改札口', en: 'South', x: -6, z: 19, axis: 'z', sign: 1, lanes: 4 },
  { name: '東改札口', en: 'East', x: 18, z: 17, axis: 'x', sign: 1, lanes: 4 },
  { name: '南東改札口', en: 'Southeast', x: 13, z: 48, axis: 'z', sign: 1, lanes: 2 },
] as const
export type Gate = (typeof gates)[number]
export const pitch = 1.52
export const along = (g: Gate, s: number, f = 0) =>
  g.axis === 'x' ? pt(g.x + g.sign * f, g.z + s) : pt(g.x + s, g.z + g.sign * f)
export const fromGate = (g: Gate, p: Pos) => (p[g.axis] - g[g.axis]) * g.sign
export const lateral = (g: Gate, p: Pos) => (g.axis === 'x' ? p.z - g.z : p.x - g.x)
// The clock is the datum for the 2F shop plan. Positive z runs toward the south exit.
export const outline = [
  [-33, -14],
  [-23, -14],
  [-23, -25],
  [32, -25],
  [32, -4],
  [18, -4],
  [18, 10],
  [36, 10],
  [36, 26],
  [19, 26],
  [19, 55],
  [7, 55],
  [7, 25],
  [-17, 25],
  [-17, 16],
  [-33, 16],
]
export const hall = [
  rect(4.5, -19.5, 55, 11),
  rect(-0.5, -9, 65, 10),
  rect(-7.5, 3, 51, 14),
  rect(1.5, 13, 69, 6),
  rect(9.5, 20.5, 53, 9),
  rect(21.5, 25.5, 29, 1),
  rect(13, 40.5, 12, 29),
]
export const pillars = [-6.6, 6.6]
  .flatMap((x) => [-6, 6].map((z) => pt(x, z)))
  .concat(
    pt(-19, -6.6),
    pt(-19, 3.5),
    pt(-20, 11),
    pt(-7, 12),
    pt(8, 12),
    pt(-17, -10),
    pt(-21, -10),
    pt(15, -10),
    pt(23, -10),
    pt(25, 20),
    pt(-10, 14),
  )
export const seats = [pt(-3, -2.4), pt(3, -2.4), pt(-3, 2.4), pt(3, 2.4)]
export const planters = [
  rect(-4.1, 0, 1.2, 3.7),
  rect(4.1, 0, 1.2, 3.7),
  rect(0, -1.75, 3.1, 1.1),
  rect(0, 1.75, 3.1, 1.1),
]
export const platformNames = { 12: '1・2　神戸三宮方面', 34: '3・4　大阪梅田方面', 67: '6・7　宝塚方面' }
export type Line = keyof typeof platformNames
// 1F is a separate playable plane. Its coordinates are offset north to keep collision and paths unambiguous.
export const lower = (p: Pos) => p.z < -60
export const zone = (p: Pos) => (!lower(p) ? 0 : p.z < -110 ? 67 : p.z < -98 ? 34 : 12)
export const decks = [
  rect(0, -92, 80, 8),
  rect(0, -104, 80, 8),
  rect(2, -116, 48, 9),
  rect(5, -135.5, 19, 33),
]
function link(line: Line, x: number, z: number, dir: number, lx: number, lz: number, lift = false) {
  const w = lift ? 2.4 : 5.6,
    d = lift ? 2.45 : 2.65
  return {
    line,
    lift,
    dir,
    top: rect(x, z, w, d),
    base: rect(lx, lz, w, d),
    entry: pt(x + dir * (w / 2 + 1.18), z),
    exit: pt(lx - dir * (w / 2 + 1.18), lz + 2.15),
  }
}
export const links = [
  link(34, -12.5, -6.65, 1, -12.5, -104),
  link(12, -12.5, 3.5, 1, -12.5, -92),
  link(67, 11.7, -6.65, -1, 12, -116),
  link(67, -7.8, -15.4, 1, -8, -116),
  link(12, -23, 3.5, 1, -23, -92, true),
  link(34, -23, -6.65, 1, -23, -104, true),
  link(67, 8.7, -16.5, 1, 5, -117, true),
]
export const stairs = links.map((l) => l.top)
export const lowerStairs = links.map((l) => l.base)
export function nearLink(p: Pos) {
  return links.find((l) => dist(p, lower(p) ? l.exit : l.entry) < 1.75)
}
function shop(
  x: number,
  z: number,
  w: number,
  d: number,
  front: 'N' | 'E' | 'W' | 'S',
  name: string,
  en: string,
  color: string,
) {
  return { ...rect(x, z, w, d), front, name, en, color }
}
export type Shop = ReturnType<typeof shop>
// Number order follows the official Hankyu/Hanshin floor directory.
export const shops = [
  shop(-28.3, -10.1, 8.6, 3.8, 'S', '551 蓬莱', 'PORK BUNS', '#992537'),
  shop(-29.25, 7.45, 6.5, 4.4, 'E', 'タリーズコーヒー', 'COFFEE', '#254c42'),
  shop(-20, -12, 4, 2.6, 'S', 'ビアードパパ', 'CREAM PUFFS', '#995224'),
  shop(-16.6, -12.1, 2.7, 2.5, 'S', 'ローソン', 'LAWSON', '#1270a4'),
  shop(-16.65, -6.65, 2.6, 2.8, 'W', 'モロゾフ', 'MOROZOFF', '#734630'),
  shop(-16.65, 3.5, 2.6, 2.8, 'W', 'ア・ラ・カンパーニュ', 'PATISSERIE', '#914836'),
  shop(-12.9, -15.7, 3.4, 2.7, 'S', '柿の葉すし', 'SUSHI', '#426247'),
  shop(-12.5, 1.21, 5.3, 1.6, 'N', 'ザ・シーズン', 'THE SEASON', '#79415b'),
  shop(-12.4, 16.9, 5.8, 5.6, 'E', 'ブックファースト', 'BOOKS', '#243e5a'),
  shop(9.65, -13.2, 2.9, 2.8, 'W', '本わらび餅の江戸屋', 'WARABI MOCHI', '#4c5534'),
  shop(14, -20.7, 6.4, 2.9, 'N', 'ローソン', 'LAWSON', '#1470b2'),
  shop(19.6, -20.7, 4.6, 2.9, 'N', 'モバイル修理救急便', 'PHONE REPAIR', '#24657c'),
  shop(11, 8.1, 4.8, 4.6, 'W', 'アドレス', 'ADDRESS', '#873c52'),
  shop(4, 22.25, 5, 4.8, 'W', 'ファレットフルール', 'FLOWERS', '#246454'),
]
export const lowerShops = [
  shop(5, -147, 3.2, 3.4, 'E', 'QB ハウス', 'BARBER', '#436495'),
  shop(5, -142, 4, 6, 'W', 'カラーフィールド', 'COSMETICS', '#9a5a65'),
  shop(5, -132, 5.4, 7.2, 'W', 'フレッズカフェ', 'CAFE & BAKERY', '#604635'),
  shop(-12, -119, 4.5, 2.6, 'S', 'ローソン', 'LAWSON', '#1270a4'),
  shop(0, -118.3, 3.9, 3.5, 'S', 'おにぎり家一粒', 'RICE BALLS', '#5f4c36'),
  shop(9, -119, 4.6, 2.5, 'S', '若菜そば', 'SOBA', '#6c452e'),
]
export const offices = [
  rect(5.9, -18.15, 4, 1.7),
  rect(16.75, 22.1, 2.45, 3.7),
  rect(13.15, 1, 9.3, 5.35),
  rect(15.85, 7, 3.8, 6.4),
  rect(-29.45, -2.1, 6.5, 5.5),
]
export const escalators = [
  rect(-29, -6.65, 5.9, 2.7),
  rect(-29, 3.5, 5.9, 2.7),
  rect(-29, 11, 5.9, 2.8),
  rect(-12.5, 11, 5.6, 2.3),
  rect(-18, -15.7, 5.4, 2.7),
  rect(21, -14.8, 5.6, 2.65),
  rect(28, -15, 5.6, 2.65),
  rect(30, 13.8, 5.6, 2.65),
]
export const edges = outline.map(([x, z], i) => {
  const [xx, zz] = outline[(i + 1) % outline.length]
  return rect((x + xx) / 2, (z + zz) / 2, abs(xx - x) + 0.26, abs(zz - z) + 0.26)
})
export const barriers = [
  ...edges,
  rect(7, 22, 0.3, 6),
  rect(18.5, 26, 1, 0.32),
  rect(8, 36.5, 1.8, 23),
  rect(18, 37.25, 1.8, 21.5),
]
export const machines = gates.map((g) => {
  const p = along(g, (-g.lanes * pitch) / 2 - 0.8, 1.1)
  return rect(p.x, p.z, 0.89, 0.73)
})
export const platformColumns = Array.from({ length: 6 }, (_, i) => pt(10.2, 23 + i * 4.2))
export const lowerColumns = [-92, -104]
  .flatMap((z) => [-36, -29, -19, -6, 3, 12, 21, 30, 36].map((x) => pt(x, z)))
  .concat(pt(-17, -116), pt(18, -116), pt(0, -124), pt(10, -124), pt(0, -139), pt(10, -139))
export const lowerBenches = [-92, -104].flatMap((z) => [
  rect(-32, z, 3, 0.9),
  rect(7.5, z, 3, 0.9),
  rect(25, z, 3, 0.9),
])
const downstairs = [
  ...lowerShops,
  ...lowerStairs,
  ...lowerBenches,
  ...lowerColumns.map((p) => rect(p.x, p.z, 0.6, 0.6)),
]
const tall = [
  ...barriers,
  ...shops,
  ...offices,
  ...links.filter((l) => l.lift).map((l) => l.top),
  ...machines,
  ...pillars.map((p) => rect(p.x, p.z, 1, 1)),
  ...platformColumns.map((p) => rect(p.x, p.z, 0.6, 0.6)),
  rect(0, 0, 1.45, 1.45),
]
// The clock garden is enclosed, including the narrow gaps under the parasols.
const walls = [
  ...tall,
  ...links.filter((l) => !l.lift).map((l) => l.top),
  ...escalators,
  ...planters,
  rect(0, 0, 7.1, 4.4),
  ...seats.map((p) => rect(p.x, p.z, 2, 0.68)),
]
export function cameraClear(p: Pos, y: number) {
  const objects = lower(p) ? downstairs : y > 1.32 ? tall : walls
  return !objects.some((b) => abs(p.x - b.x) < b.w / 2 + 0.14 && abs(p.z - b.z) < b.d / 2 + 0.14)
}
export const dividers: Rect[] = []
for (const g of gates) {
  const half = (g.lanes * pitch) / 2
  for (let i = 0; i <= g.lanes; i++) {
    const p = along(g, i * pitch - half)
    walls.push(rect(p.x, p.z, g.axis === 'x' ? 1.85 : 0.36, g.axis === 'x' ? 0.36 : 1.85))
  }
  const [lo, hi] = g.sign < 0 ? [-23, 32] : g.axis === 'x' ? [10, 26] : g.z > 30 ? [7, 19] : [-17, 7]
  const c = g.axis === 'x' ? g.z : g.x
  for (const [a, b] of [
    [lo, c - half],
    [c + half, hi],
  ]) {
    const p = along(g, (a + b) / 2 - c)
    dividers.push(rect(p.x, p.z, g.axis === 'x' ? 0.26 : b - a, g.axis === 'x' ? b - a : 0.26))
  }
}
walls.push(...dividers)

export function clear(p: Pos, r = 0.29) {
  const down = lower(p)
  const area = down ? decks : hall
  if (
    !area.some(
      (b) => abs(p.x - b.x) <= b.w / 2 + (down ? -r : 0) && abs(p.z - b.z) <= b.d / 2 + (down ? -r : 0),
    )
  )
    return false
  return !(down ? downstairs : walls).some(
    (b) => abs(p.x - b.x) < b.w / 2 + r && abs(p.z - b.z) < b.d / 2 + r,
  )
}
function slide(p: Pos, x: number, z: number) {
  if (clear(pt(p.x + x, p.z))) p.x += x
  if (clear(pt(p.x, p.z + z))) p.z += z
}
// Project the step along a passenger's shoulder instead of stopping both axes.
function walkInCrowd(p: Pos, dx: number, dz: number, people: Person[]) {
  for (const n of people) {
    const x = p.x - n.x,
      z = p.z - n.z
    if (abs(x) > 1 || abs(z) > 1) continue
    const radius = n.role === 'seat' ? 0.68 : 0.55
    const next = Math.hypot(x + dx, z + dz)
    const d = Math.hypot(x, z)
    if (next >= radius || next >= d || next === 0) continue
    const push = (min(radius, d) - next) / next
    dx += (x + dx) * push
    dz += (z + dz) * push
  }
  slide(p, dx, dz)
}
function line(a: Pos, b: Pos, r = 0.26) {
  const n = Math.ceil(dist(a, b) * 5)
  for (let i = 1; i <= n; i++)
    if (!clear(pt(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n), r)) return false
  return true
}
// Shortest walkable route through the same gate lanes used by the player.
export function routeTo(start: Pos, end: Pos) {
  if (line(start, end, 0.29)) return [pt(end.x, end.z)]
  const step = 0.5,
    key = (x: number, z: number) => (x + 45) * 180 + z + 60
  const q = [pt(round(start.x / step), round(start.z / step))],
    from = [-1]
  const seen = new Set<number>([key(q[0].x, q[0].z)])
  let best = 0,
    near = Infinity
  const world = (i: number) => pt(q[i].x * step, q[i].z * step)
  for (let i = 0; i < q.length; i++) {
    const a = q[i],
      d = dist(world(i), end)
    if (d < near) {
      best = i
      near = d
    }
    if (d < 0.45) break
    for (const [dx, dz] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      const x = a.x + dx,
        z = a.z + dz,
        k = key(x, z)
      if (seen.has(k)) continue
      seen.add(k)
      if (clear(pt(x * step, z * step))) {
        q.push(pt(x, z))
        from.push(i)
      }
    }
  }
  // Skip intermediate straight sections so the responder can keep walking at corners.
  const path: Pos[] = []
  for (let i = best; i > 0; i = from[i]) {
    const a = world(i),
      b = world(from[i]),
      p = path.at(-1)
    if (!p || (p.x - a.x) * (a.z - b.z) !== (p.z - a.z) * (a.x - b.x)) path.push(a)
  }
  const route = path.reverse()
  // Keep the first axis-aligned segment when the start is off the grid.
  if (route.length && clear(world(0)) && !line(start, route[0], 0.29)) route.unshift(world(0))
  return route
}
const person = (p: Pos, role: Person['role'], yaw = 0): Person => ({
  ...p,
  role,
  yaw,
  walk: 0,
  phone: role === 'seat' || role === 'lean',
  hit: 0,
  goal: { ...p },
  home: { ...p },
  wait: 0,
})
const walkers = [pt(-5, -9), pt(4.8, -10), pt(-5, 9), pt(6, 10)]
export class Station {
  player = { ...spawn, yaw: 0, walk: 0 }
  camera = 0
  pitch = defaultPitch
  time = 0
  passengers = [
    ...walkers.map((p) => person(p, 'walk')),
    ...seats.map((p) => person(pt(p.x, p.z + Math.sign(p.z) * 0.39), 'seat', p.z < 0 ? 0 : Math.PI)),
    ...[-1, 1].flatMap((x) =>
      [-1, 1].map((z) => person(pt(x * 5.75, z * 6), 'lean', (x * Math.PI) / 2)),
    ),
  ]
  staff?: Person
  officer?: Person
  phase: 'calm' | 'responding' | 'reporting' | 'called' | 'pursuit' | 'caught' = 'calm'
  victim?: Person
  timer = 0
  reportAt = 0
  punch = 0
  inside = true
  crossings = 0
  lastGate = ''
  message = ''
  ttl = 0
  flash = 0
  route: Pos[] = []
  replan = 0
  onSound: (hz: number, seconds: number) => void = () => {}
  random = Math.random
  announce(s: string, ttl = 2) {
    this.message = s
    this.ttl = ttl
  }
  lastLink?: (typeof links)[number]
  transfer() {
    const p = this.player,
      l = nearLink(p)
    if (!l || this.phase === 'caught') return false
    const down = !lower(p)
    Object.assign(p, down ? l.exit : l.entry)
    p.walk = 0
    p.yaw = ((down ? l.dir : -l.dir) * Math.PI) / 2
    this.camera = p.yaw
    this.pitch = defaultPitch
    this.lastLink = l
    this.replan = 0
    this.announce(down ? '1F　' + platformNames[l.line] : '2F　中央コンコース')
    this.onSound(down ? 490 : 660, 0.15)
    return true
  }
  reset() {
    const { onSound, random } = this
    Object.assign(this, new Station(), { onSound, random })
  }
  strike() {
    if (this.phase === 'caught' || this.punch > 0) return
    this.punch = 0.38
    this.onSound(215, 0.07)
    const n = this.passengers
      .filter((n) => dist(n, this.player) < 2 && line(this.player, n, 0.04))
      .sort((a, b) => dist(a, this.player) - dist(b, this.player))[0]
    if (!n) return
    this.player.yaw = atan2(this.player.x - n.x, this.player.z - n.z)
    n.hit = 1.6
    n.phone = false
    this.flash = 0.12
    this.onSound(92, 0.13)
    if (this.phase !== 'calm') return
    this.phase = 'responding'
    this.victim = n
    const desk = dist(n, pt(4.7, -16)) < dist(n, pt(14.6, 21)) ? pt(4.7, -16) : pt(14.6, 21)
    this.staff = person(desk, 'staff')
    this.route = routeTo(this.staff, n)
    this.announce('駅員が向かっています')
  }
  advance(p: Person, dt: number, speed: number) {
    const goal = this.route[0]
    if (!goal) {
      p.walk = 0
      return
    }
    const d = dist(p, goal)
    if (d < 0.001) {
      this.route.shift()
      return
    }
    p.yaw = atan2(p.x - goal.x, p.z - goal.z)
    const step = min(d, speed * dt)
    p.walk = speed
    slide(p, -sin(p.yaw) * step, -cos(p.yaw) * step)
    if (dist(p, goal) < 0.001) this.route.shift()
  }
  incident(dt: number) {
    if (!this.staff || !this.victim) return
    this.timer -= dt
    if (this.phase === 'responding') {
      this.advance(this.staff, dt, 3.8)
      if (dist(this.staff, this.victim) < 1.6 && line(this.staff, this.victim, 0.04)) {
        this.staff.yaw = atan2(this.staff.x - this.victim.x, this.staff.z - this.victim.z)
        this.staff.walk = 0
        this.staff.phone = true
        this.phase = 'reporting'
        this.timer = 2.6
        this.announce('駅員「警察を呼びます！」')
      }
    } else if (this.phase === 'reporting' && this.timer <= 0) {
      this.phase = 'called'
      this.reportAt = this.time
      this.timer = 10 + this.random() * 4
      this.announce('通報済み　警察が向かっています', 3)
    } else if (this.phase === 'called' && this.timer <= 0) {
      const entries = [pt(0, -24), pt(-6, 24), pt(22, 17), pt(13, 53)]
      const target = lower(this.player) ? this.lastLink!.entry : this.player
      entries.sort((a, b) => dist(a, target) - dist(b, target))
      this.officer = person(entries[0], 'police')
      this.phase = 'pursuit'
      this.staff.phone = false
      this.onSound(710, 0.35)
      this.announce('警察官「止まりなさい！」')
    } else if (this.phase === 'pursuit' && this.officer) {
      this.replan -= dt
      if (this.replan <= 0) {
        const o = this.officer
        let target: Pos = this.player
        if (zone(o) !== zone(this.player)) {
          const upstairs = !lower(o)
          const l = upstairs ? this.lastLink! : links.find((l) => l.line === zone(o))!
          target = upstairs ? l.entry : l.exit
          if (dist(o, target) < 0.8) {
            Object.assign(o, upstairs ? l.exit : l.entry)
            target = zone(o) === zone(this.player) ? this.player : this.lastLink!.entry
          }
        }
        this.route = routeTo(o, target)
        this.replan = 0.65
      }
      this.advance(this.officer, dt, 5.5)
      if (dist(this.officer, this.player) < 1.2 && line(this.officer, this.player, 0.08)) {
        this.phase = 'caught'
        this.timer = 3
        this.officer.walk = this.player.walk = 0
        this.announce('身柄を確保されました　時計台に戻ります', 3)
      }
    } else if (this.phase === 'caught' && this.timer <= 0) this.reset()
  }
  step(dt: number, forward: number, side: number) {
    this.time += dt
    this.ttl -= dt
    this.flash -= dt
    this.punch -= dt
    if (this.phase === 'caught') {
      this.incident(dt)
      return
    }
    const p = this.player,
      origin = pt(p.x, p.z)
    const speed = 4.3 / max(1, Math.hypot(forward, side))
    let dx = (side * cos(this.camera) - forward * sin(this.camera)) * speed
    let dz = -(forward * cos(this.camera) + side * sin(this.camera)) * speed
    // Ease into the nearest lane when approaching head-on. Keep lateral input free.
    if (!lower(p))
      for (const g of gates) {
        const horizontal = g.axis === 'x'
        const forwardSpeed = horizontal ? dx : dz,
          crossSpeed = horizontal ? dz : dx
        const offset = p[g.axis] - g[g.axis]
        if (
          abs(offset) > 2.85 ||
          offset * forwardSpeed >= 0 ||
          abs(crossSpeed) > 0.35 * abs(forwardSpeed)
        )
          continue
        const lane = lateral(g, p) / pitch + (g.lanes - 1) / 2
        const index = round(lane)
        if (index < 0 || index >= g.lanes || abs(lane - index) > 0.47) continue
        const correction = (index - lane) * pitch
        const rate = Math.sign(correction) * min(abs(forwardSpeed) * 0.62, abs(correction) * 9)
        if (horizontal) dz += rate
        else dx += rate
      }
    const magnitude = Math.hypot(dx, dz)
    if (magnitude > 4.3) {
      dx *= 4.3 / magnitude
      dz *= 4.3 / magnitude
    }
    p.walk = min(4.3, magnitude)
    if (p.walk > 0.1 && this.punch < 0.15) p.yaw = atan2(-dx, -dz)
    walkInCrowd(p, dx * dt, dz * dt, this.passengers)
    if (!lower(p))
      for (const gate of gates) {
        const before = fromGate(gate, origin),
          after = fromGate(gate, p)
        if (abs(lateral(gate, p)) > (gate.lanes * pitch) / 2) continue
        if ((before < 0 && after >= 0) || (before >= 0 && after < 0)) {
          this.inside = after < 0
          this.crossings++
          this.lastGate = gate.name
          this.announce(gate.name + (this.inside ? '　入場' : '　出場'), 1.5)
          this.onSound(this.inside ? 940 : 745, 0.1)
        }
      }
    for (const n of this.passengers) {
      n.hit -= dt
      if (this.victim === n || n.hit > 0) {
        n.walk = 0
        continue
      }
      if (n.role !== 'walk') {
        n.phone = true
        continue
      }
      n.wait -= dt
      if (n.wait > 0) continue
      if (dist(n, n.goal) < 0.1) {
        n.walk = 0
        n.wait = 0.3 + this.random() * 1.8
        for (let i = 0; i < 12; i++) {
          const target = pt(n.home.x + (this.random() - 0.5) * 7, n.home.z + (this.random() - 0.5) * 7)
          if (line(n, target, 0.42)) {
            n.goal = target
            break
          }
        }
      } else {
        n.walk = 1.12
        n.yaw = atan2(n.x - n.goal.x, n.z - n.goal.z)
        const lookAhead = pt(n.x - sin(n.yaw) * 0.32, n.z - cos(n.yaw) * 0.32)
        if (
          dist(lookAhead, p) < 0.69 ||
          this.passengers.some((other) => other !== n && dist(lookAhead, other) < 0.62)
        ) {
          n.walk = 0
          n.goal = pt(n.x, n.z)
          n.yaw = atan2(n.x - p.x, n.z - p.z)
        } else slide(n, -sin(n.yaw) * dt * n.walk, -cos(n.yaw) * dt * n.walk)
      }
    }
    this.incident(dt)
  }
}
