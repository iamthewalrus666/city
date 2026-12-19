// Station coordinates are in game metres, north is -z, east +x.
export type Pos = { x: number; z: number; stair?: Link }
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
  { name: '北改札口', en: 'North', x: 0, z: -22.8, axis: 'z', sign: -1, lanes: 5 },
  { name: '南改札口', en: 'South', x: -6, z: 19, axis: 'z', sign: 1, lanes: 4 },
  { name: '東改札口', en: 'East', x: 18, z: 18, axis: 'x', sign: 1, lanes: 4 },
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
  [-23, -28.8],
  [32, -28.8],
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
  rect(4.5, -21.4, 55, 14.8),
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
    pt(-19, -7.55),
    pt(-19, 3.5),
    pt(-20, 11),
    pt(-7, 12),
    pt(8, 12),
    pt(-17, -10),
    pt(-21, -10),
    pt(15, -10),
    pt(23, -10),
    pt(25, 20),
    pt(-11, 11),
  )
export const seats = [pt(-3, -2.4), pt(3, -2.4), pt(-3, 2.4), pt(3, 2.4)]
export const planters = [
  rect(-4.1, 0, 1.2, 3.7),
  rect(4.1, 0, 1.2, 3.7),
  rect(0, -1.75, 3.1, 1.1),
  rect(0, 1.75, 3.1, 1.1),
]
export const platformNames = {
  outside: '南東口　改札外',
  1: '1　降車専用',
  12: '1・2　神戸三宮方面',
  34: '3・4　大阪梅田方面',
  67: '6・7　宝塚方面',
}
export type Line = keyof typeof platformNames
// Keep the two navigation grids disjoint, but render them in one continuous space.
export const floorHeight = 5.36,
  floorOffset = 95.7
export const lower = (p: Pos) => p.z < -60
export const zone = (p: Pos) =>
  !lower(p) ? 0 : p.z < -110 ? 67 : p.z < -98 ? 34 : p.z < -86 ? 12 : p.x > 27 ? ('outside' as const) : 1
export const decks = [
  rect(0, -92, 80, 8),
  rect(0, -104, 80, 8),
  rect(5, -116, 70, 9),
  rect(5, -135.5, 19, 33),
  rect(-6.5, -80, 67, 8),
  rect(36, -78.5, 18, 11),
]
export const flightSteps = 16,
  tread = 0.27,
  landing = 1.35,
  flight = flightSteps * tread
export const run = 2 * flight + landing
const opening = 6.2
export const escalatorSpeed = 1.45
// dir points out of the stairwell onto the concourse. The lower mouth faces the other way.
function link(
  code: string,
  line: Line,
  lip: number,
  z: number,
  dir: number,
  kind: 'stairs' | 'lift' | 'up' | 'down' = 'stairs',
) {
  const lift = kind === 'lift',
    moving = kind === 'up' || kind === 'down'
  const w = lift ? 2.4 : moving ? 5.38 : opening,
    length = lift ? w : run,
    d = moving ? 2.1 : 2.45
  const foot = lip - dir * length
  return {
    code,
    line,
    kind,
    lift,
    moving,
    dir,
    lip,
    foot,
    top: rect(lip - (dir * w) / 2, z, w, d),
    base: rect((lip + foot) / 2, z - floorOffset, length, d),
    entry: pt(lip + dir * 1.05, z),
    exit: pt(foot - dir * 1.05, z - floorOffset),
  }
}
export type Link = ReturnType<typeof link>
export const links = [
  link('E', 34, -9.1, -7.55, 1),
  link('O', 34, 8.65, -7.55, -1),
  link('F', 12, -9.1, 3.65, 1),
  link('P', 12, 8.65, 3.65, -1),
  link('D', 67, -4.75, -17.3, 1),
  link('N', 67, 13.45, -17.3, -1),
  link('G', 1, -9.2, 13.75, 1),
  link('Q', 1, 10.1, 13.75, -1),
  link('S', 'outside', 27.8, 13.75, -1),
  link('1', 34, -22.54, -7.55, 1, 'lift'),
  link('2', 12, -22.54, 3.65, 1, 'lift'),
  link('3', 67, 8.05, -17.3, -1, 'lift'),
  link('A', 34, -27.1, -7.55, 1, 'up'),
  link('B', 12, -27.1, 3.65, 1, 'up'),
  link('C', 1, -27.1, 13.75, 1, 'up'),
  link('西', 67, -16.85, -17.3, 1, 'up'),
  link('K', 67, 4.15, -20.76, -1, 'down'),
  link('R', 67, 26.4, -17.3, -1, 'up'),
]
export const flights = links.filter((l) => !l.lift)
export const lowerStairs = links.map((l) => l.base)
export function nearLink(p: Pos) {
  return p.stair ? undefined : links.find((l) => l.lift && dist(p, lower(p) ? l.exit : l.entry) < 1.45)
}
export const progress = (p: Pos, l: Link) => (l.lip - p.x) * l.dir
export function drop(l: Link, s: number) {
  const d = max(0, min(run, s))
  return l.moving
    ? (floorHeight * d) / run
    : (floorHeight * (min(flight, d) + max(0, d - flight - landing))) / (2 * flight)
}
export function worldPoint(p: Pos) {
  return {
    x: p.x,
    y: p.stair ? -drop(p.stair, progress(p, p.stair)) : lower(p) ? -floorHeight : 0,
    z: p.z + (lower(p) ? floorOffset : 0),
  }
}
export function mapPoint(p: Pos) {
  return p.stair && progress(p, p.stair) > run / 2 ? pt(p.x, p.z - floorOffset) : p
}
// Only enter through a mouth. Keep the walking surface, including the landing,
// in world coordinates until both feet clear the end of the flight.
function onSteps(p: Pos, dx: number, dz: number, dt: number) {
  if (!p.stair) {
    const down = lower(p)
    const l = flights.find((l) => {
      if (l.moving && down !== (l.kind === 'up')) return false
      const d = down ? progress(p, l) - run : -progress(p, l)
      const approach = dx * l.dir * (down ? 1 : -1)
      return (
        approach > 0 &&
        d >= 0 &&
        d - approach <= 0.29 &&
        abs(p.z - (down ? l.base : l.top).z) < l.top.d / 2 - 0.24
      )
    })
    if (!l) return false
    if (down) p.z += floorOffset
    p.stair = l
  }
  const l = p.stair
  const w = l.top.d / 2 - 0.38
  p.z = l.top.z + max(-w, min(w, p.z + dz - l.top.z))
  const direction = l.kind === 'up' ? l.dir : -l.dir
  if (l.moving) dx = direction * (escalatorSpeed * dt + max(0, dx * direction) * 0.65)
  p.x += dx
  const s = progress(p, l)
  if (s < -0.3 || s > run + 0.3) {
    if (s > run) p.z -= floorOffset
    p.stair = undefined
  }
  return true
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
  shop(-28.3, -11.1, 8.6, 3.8, 'S', '551 蓬莱', 'PORK BUNS', '#992537'),
  shop(-29.25, 7.45, 6.5, 4.4, 'E', 'タリーズコーヒー', 'COFFEE', '#254c42'),
  shop(-20, -12, 4, 2.6, 'S', 'ビアードパパ', 'CREAM PUFFS', '#995224'),
  shop(-16.6, -12.1, 2.7, 2.5, 'S', 'ローソン', 'LAWSON', '#1270a4'),
  shop(-16.65, -7.55, 2.6, 2.8, 'W', 'モロゾフ', 'MOROZOFF', '#734630'),
  shop(-16.65, 3.65, 2.6, 2.8, 'W', 'ア・ラ・カンパーニュ', 'PATISSERIE', '#914836'),
  shop(-12.9, -15.7, 3.4, 2.7, 'S', '柿の葉すし', 'SUSHI', '#426247'),
  shop(-12.5, 1.21, 5.3, 1.6, 'N', 'ザ・シーズン', 'THE SEASON', '#79415b'),
  shop(-12.4, 17.7, 5.8, 5.1, 'E', 'ブックファースト', 'BOOKS', '#243e5a'),
  shop(9.65, -13.2, 2.9, 2.8, 'W', '本わらび餅の江戸屋', 'WARABI MOCHI', '#4c5534'),
  shop(14, -24.5, 6.4, 2.9, 'N', 'ローソン', 'LAWSON', '#1470b2'),
  shop(19.6, -24.5, 4.6, 2.9, 'N', 'モバイル修理救急便', 'PHONE REPAIR', '#24657c'),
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
  rect(5.1, -22.3, 2.35, 0.96),
  rect(16.75, 23, 2.45, 3.7),
  rect(13.15, -0.2, 9.3, 4.8),
  rect(15.85, 7.6, 3.8, 5.3),
  rect(-29.45, -2.1, 6.5, 5.5),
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
export const lowerColumns = [-92, -104, -80]
  .flatMap((z) => [-6, 3, 23, 30, 36].map((x) => pt(x, z)))
  .concat(pt(-17, -116), pt(18, -116), pt(0, -124), pt(10, -124), pt(0, -139), pt(10, -139))
export const lowerBenches = [-92, -104, -80].flatMap((z) => [
  rect(-3, z, 3, 0.9),
  rect(6.3, z, 3, 0.9),
  rect(25, z, 3, 0.9),
])
export const exitDivider = rect(27, -78.5, 0.32, 11)
const downstairs = [
  exitDivider,
  rect(38, -92, 0.16, 3.5),
  rect(38, -104, 0.16, 3.5),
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
  player: Pos & { yaw: number; walk: number } = { ...spawn, yaw: 0, walk: 0 }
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
    if (!n || this.player.stair) return
    this.player.yaw = atan2(this.player.x - n.x, this.player.z - n.z)
    n.hit = 1.6
    n.phone = false
    this.flash = 0.12
    this.onSound(92, 0.13)
    if (this.phase !== 'calm') return
    this.phase = 'responding'
    this.victim = n
    const desk = dist(n, pt(3.2, -20.35)) < dist(n, pt(14.6, 21)) ? pt(3.2, -20.35) : pt(14.6, 21)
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
      const entries = [pt(0, -27.7), pt(-6, 24), pt(22, 17), pt(13, 53)]
      const target =
        this.player.stair?.entry ?? (lower(this.player) ? this.lastLink!.entry : this.player)
      entries.sort((a, b) => dist(a, target) - dist(b, target))
      this.officer = person(entries[0], 'police')
      this.phase = 'pursuit'
      this.staff.phone = false
      this.onSound(710, 0.35)
      this.announce('警察官「止まりなさい！」')
    } else if (this.phase === 'pursuit' && this.officer) {
      const o = this.officer,
        p = this.player
      this.replan -= dt
      const targetLine = p.stair?.line ?? zone(p)
      const current = zone(o)
      // On a flight the officer can turn around if the player doubles back.
      if (o.stair) {
        const l = o.stair
        const direction = p.stair === l ? Math.sign(p.x - o.x) : targetLine === l.line ? -l.dir : l.dir
        o.walk = 5.5
        o.yaw = (-direction * Math.PI) / 2
        onSteps(o, direction * dt * o.walk, p.stair === l ? max(-dt * 2, min(dt * 2, p.z - o.z)) : 0, dt)
        this.replan = 0
      } else {
        const crossing = current !== targetLine || p.stair !== undefined
        let target: Pos = p
        let passage: Link | undefined
        if (crossing) {
          const platform = current || targetLine
          const end = (l: Link) => (current ? l.exit : l.entry)
          const candidates = flights.filter((l) => !l.moving && l.line === platform)
          passage =
            p.stair && !p.stair.moving && p.stair.line === platform
              ? p.stair
              : candidates.sort(
                  (a, b) =>
                    dist(o, end(a)) +
                    dist(p, current ? a.entry : a.exit) -
                    dist(o, end(b)) -
                    dist(p, current ? b.entry : b.exit),
                )[0]
          target = end(passage)
        }
        if (passage && dist(o, target) < 1.18 && abs(o.z - target.z) < 0.55) {
          o.walk = 5.5
          const direction = current ? passage.dir : -passage.dir
          o.yaw = (-direction * Math.PI) / 2
          const dx = direction * dt * o.walk
          if (!onSteps(o, dx, 0, dt)) slide(o, dx, 0)
          this.replan = 0
        } else {
          if (this.replan <= 0) {
            this.route = routeTo(o, target)
            this.replan = 0.5
          }
          this.advance(o, dt, 5.5)
        }
      }
      const a = worldPoint(o),
        b = worldPoint(p)
      const near = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1.2
      if (
        near &&
        (p.stair || o.stair ? !p.stair || !o.stair || p.stair === o.stair : line(o, p, 0.08))
      ) {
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
    const stair = p.stair
    if (onSteps(p, dx * dt, dz * dt, dt)) {
      if (p.stair?.moving) p.yaw = (-(p.stair.kind === 'up' ? 1 : -1) * p.stair.dir * Math.PI) / 2
      if (stair && !p.stair) {
        this.lastLink = stair
        this.replan = 0
      }
    } else walkInCrowd(p, dx * dt, dz * dt, this.passengers)
    if (!lower(p) && !p.stair && !stair)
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
