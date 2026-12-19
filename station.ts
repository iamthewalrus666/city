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
  { name: '東改札口', en: 'East', x: 17, z: 13, axis: 'x', sign: 1, lanes: 4 },
  { name: '南東改札口', en: 'Southeast', x: 9, z: 48, axis: 'z', sign: 1, lanes: 2 },
] as const
export type Gate = (typeof gates)[number]
export const pitch = 1.52
export const along = (g: Gate, s: number, f = 0) =>
  g.axis === 'x' ? pt(g.x + g.sign * f, g.z + s) : pt(g.x + s, g.z + g.sign * f)
export const fromGate = (g: Gate, p: Pos) => (p[g.axis] - g[g.axis]) * g.sign
export const lateral = (g: Gate, p: Pos) => (g.axis === 'x' ? p.z - g.z : p.x - g.x)
export const pillars = [-13, -6.6, 6.6, 13]
  .flatMap((x) => [-13, -6, 6, 13].map((z) => pt(x, z)))
  .filter((p) => !(p.x > 0 && p.z === 13))
export const seats = [pt(-3, -2.4), pt(3, -2.4), pt(-3, 2.4), pt(3, 2.4)]
export const planters = [
  rect(-4.1, 0, 1.2, 3.7),
  rect(4.1, 0, 1.2, 3.7),
  rect(0, -1.75, 3.1, 1.1),
  rect(0, 1.75, 3.1, 1.1),
]
export const stairs = [
  rect(-12, -9.5, 5.6, 3.5),
  rect(-12, 0, 5.6, 3.5),
  rect(-12, 9.5, 5.6, 3.5),
  rect(12, -10, 5.6, 4),
]
export const shops = [
  rect(-17.6, -13.6, 3, 8.4),
  rect(-17.6, -4.6, 3, 8.4),
  rect(-17.6, 4.6, 3, 8.4),
  rect(-17.6, 13.6, 3, 8.4),
  rect(15.7, -4, 2.4, 6),
  rect(15.7, 3, 2.4, 7),
]
export const offices = [rect(6.3, -18.15, 4, 1.7), rect(16.2, 7.8, 1.6, 3.1)]
export const barriers = [
  rect(-19, 0, 0.4, 54),
  rect(21, 0, 0.4, 54),
  rect(17, -6, 0.35, 32),
  rect(17, 17.6, 0.35, 3.2),
  rect(1, -27, 40, 0.32),
  rect(-8, 27, 22, 0.32),
  rect(18, 27, 6, 0.32),
  rect(3, 37, 0.32, 36),
  rect(15, 37, 0.32, 36),
  rect(9, 55, 12, 0.32),
  rect(0, 19, 6, 0.32),
  rect(16, 19, 2, 0.32),

  rect(4, 34, 1.8, 28),
  rect(14, 34, 1.8, 28),
]
export const machines = gates.map((g) => {
  const p = along(g, (-g.lanes * pitch) / 2 - 0.8, 1.1)
  return rect(p.x, p.z, 0.89, 0.73)
})
export const platformColumns = Array.from({ length: 6 }, (_, i) => pt(6.2, 23 + i * 4.2))
const tall = [
  ...barriers,
  ...shops,
  ...offices,
  ...machines,
  ...pillars.map((p) => rect(p.x, p.z, 1, 1)),
  ...platformColumns.map((p) => rect(p.x, p.z, 0.6, 0.6)),
  rect(0, 0, 1.45, 1.45),
]
// The clock garden is enclosed, including the narrow gaps under the parasols.
const walls = [
  ...tall,
  ...stairs,
  ...planters,
  rect(0, 0, 7.1, 4.4),
  ...seats.map((p) => rect(p.x, p.z, 2, 0.68)),
]
export function cameraClear(p: Pos, y: number) {
  const objects = y > 1.5 ? tall : walls
  return !objects.some((b) => abs(p.x - b.x) < b.w / 2 + 0.14 && abs(p.z - b.z) < b.d / 2 + 0.14)
}
export const dividers: Rect[] = []
for (const g of gates) {
  const half = (g.lanes * pitch) / 2
  for (let i = 0; i <= g.lanes; i++) {
    const p = along(g, i * pitch - half)
    walls.push(rect(p.x, p.z, g.axis === 'x' ? 1.85 : 0.36, g.axis === 'x' ? 0.36 : 1.85))
  }
  const [lo, hi] =
    g.name === '北改札口'
      ? [-19, 17]
      : g.name === '南改札口'
        ? [-19, 3]
        : g.name === '東改札口'
          ? [9.5, 19]
          : [3, 15]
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
  if (p.z < -27 + r || p.z > 55 - r || p.x < -19 + r || p.x > 21 - r) return false
  if (p.z > 27 - r && (p.x < 3 + r || p.x > 15 - r)) return false
  return !walls.some((b) => abs(p.x - b.x) < b.w / 2 + r && abs(p.z - b.z) < b.d / 2 + r)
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
    const desk = dist(n, pt(5, -16)) < dist(n, pt(14, 8)) ? pt(5, -16) : pt(14, 8)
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
      const entries = [pt(0, -24), pt(-6, 24), pt(19, 13), pt(9, 53)]
      entries.sort((a, b) => dist(a, this.player) - dist(b, this.player))
      this.officer = person(entries[0], 'police')
      this.phase = 'pursuit'
      this.staff.phone = false
      this.onSound(710, 0.35)
      this.announce('警察官「止まりなさい！」')
    } else if (this.phase === 'pursuit' && this.officer) {
      this.replan -= dt
      if (this.replan <= 0) {
        this.route = routeTo(this.officer, this.player)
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
    const dx = (side * cos(this.camera) - forward * sin(this.camera)) * speed
    const dz = -(forward * cos(this.camera) + side * sin(this.camera)) * speed
    p.walk = Math.hypot(dx, dz)
    if (p.walk > 0.1 && this.punch < 0.15) p.yaw = atan2(-dx, -dz)
    walkInCrowd(p, dx * dt, dz * dt, this.passengers)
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
