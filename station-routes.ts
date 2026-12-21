import {
  type Pos,
  type Link,
  type Gate,
  type Station,
  pt,
  dist,
  lower,
  links,
  gates,
  pitch,
  lateral,
  fromGate,
  walkGrid as grid,
  clear,
  line,
  progress,
  run,
  shops,
  lowerShops,
} from './station.ts'
import { inCoach, landing2, car } from './station-train.ts'

function place(
  id: string,
  name: string,
  detail: string,
  x: number,
  z: number,
  group: 'line' | 'gate' | 'city' | 'arrive' | 'hall' | 'shop',
  badge: string,
) {
  return { id, name, detail, ...pt(x, z), group, badge }
}
// Stop on the customer side. Four counters have an escalator or a column
// directly in front and are approached just to the side of it.
const shopDoors = [...shops, ...lowerShops].map((b, i) => {
  const x = b.x + (b.front === 'E' ? 1 : b.front === 'W' ? -1 : 0) * (b.w / 2 + 1.1)
  const z = b.z + (b.front === 'S' ? 1 : b.front === 'N' ? -1 : 0) * (b.d / 2 + 1.1)
  const approach: Record<number, number[]> = {
    0: [-26.5, -8],
    3: [-15.75, -10],
    4: [-18.5, -7],
    5: [-18.5, 4.5],
  }
  const [u, v] = approach[i] ?? [x, z]
  const name =
    b.en === 'LAWSON' ? b.name + [' 西', ' 北', ' 1F'][i === 3 ? 0 : i === 10 ? 1 : 2] : b.name
  return place(
    'shop' + (i + 1),
    name,
    i >= shops.length
      ? '宝塚方面'
      : i === 10 || i === 11
        ? '北改札外'
        : i === 13
          ? '南改札外'
          : '中央コンコース',
    u,
    v,
    'shop',
    String(i + 1),
  )
})
export const places = [
  place('clock', 'カリヨンの鐘', '中央コンコース', 0, 5.5, 'hall', '◆'),
  place('1', '神戸三宮', '1号線・乗車', 0, -89, 'line', '1'),
  place('2', '神戸三宮', '2号線・車内見学', landing2.x, landing2.z, 'line', '2'),
  place('3', '大阪梅田', '3号線・乗車', 0, -102, 'line', '3'),
  place('4', '大阪梅田', '4号線・乗車', 0, -107, 'line', '4'),
  place('5', '今津', '5号線・乗車', 13, 40, 'line', '5'),
  place('6', '宝塚', '6号線・乗車', 11, -134, 'line', '6'),
  place('7', '宝塚', '7号線・乗車', -2, -134, 'line', '7'),
  place('north', '北改札口', '北西口・北東口', 0, -27.2, 'gate', '北'),
  place('south', '南改札口', '南西口方面', -6, 23.5, 'gate', '南'),
  place('east', '東改札口', 'ガーデンズ方面', 22, 17, 'gate', '東'),
  place('se', '南東改札口', '5号線の南端', 13, 51, 'gate', '南東'),
  place('nw', '北西口', '甲風園・タクシー', -25, -131, 'city', 'NW'),
  place('sw', '南西口', 'バスのりば', -12, -65, 'city', 'SW'),
  place('foyer', '南東口', '駅前広場', 39, -77, 'city', 'SE'),
  place('crossing', '南踏切', '自由通路', 11.8, -68, 'city', '踏'),
  place('acta', 'アクタ西宮', '北東口・時計回廊', 55.5, -26, 'city', 'NE'),
  place('gardens', 'ガーデンズ', '東口・噴水の庭', 53, 23, 'city', '庭'),
  place('arts', '芸術文化センター', '南西・音楽広場', -48, 28, 'city', '楽'),
  place('walk', '空中遊歩道', '南東改札と噴水の庭を結ぶ道', 55, 46, 'city', '空'),
  place('library', '街の本棚', 'アクタ・時計回廊', 54, -21, 'city', '本'),
  place('taxi', 'タクシー乗り場', '甲風園方面', -32, -135, 'city', '車'),
  place('bus', 'バス乗り場 1', '南西口', -26, -63, 'city', 'バ'),
  place('cycle', '駐輪場', '南東口', 36, -68, 'city', '輪'),
  place('wc2', 'お手洗い', '西側通路', -24, -2, 'hall', 'WC'),
  place('wc1', 'お手洗い', '宝塚方面', 25.25, -118.2, 'hall', 'WC'),
  place('pass', '定期券うりば', 'カリヨン東側', 7.25, 0, 'hall', '定'),
  place('info', 'ごあんない', '東改札内', 14.25, 23, 'hall', '案'),
  place('staff', '有人改札', '北改札内', 5, -22.75, 'hall', '人'),
  place('locker', 'コインロッカー', '北改札外', 6, -26.75, 'hall', '鍵'),
  place('ticketS', '南 きっぷうりば', '南改札外', -10.5, 33, 'hall', '券'),
  place('ticketE', '東 きっぷうりば', '東改札外', 33, 24, 'hall', '券'),
  place('arr1', '1号線 降車側', '降車専用', 0, -78, 'arrive', '1'),
  place('arr4', '4号線 降車側', '降車専用', 0, -113, 'arrive', '4'),
  place('arr6', '6号線 降車側', '降車専用', 21, -146, 'arrive', '6'),
  place('arr7', '7号線 降車側', '降車専用', -11, -146, 'arrive', '7'),
  ...shopDoors,
]
export type Place = (typeof places)[number]
export const placeName = (p: Place) => (p.group === 'line' ? p.badge + '号線　' + p.name : p.name)
export type Waypoint = Pos & { passage?: Link; gate?: Gate }
export type Journey = { points: Waypoint[]; distance: number }

function through(a: Pos, b: Pos) {
  return gates.find((g) => {
    const x = fromGate(g, a),
      y = fromGate(g, b)
    return x < 0 !== y < 0 && Math.abs(lateral(g, b)) < (pitch * g.lanes) / 2
  })
}
const transfers = new Map<number, { from: number; l: Link }[]>()
function connect(a: Pos, b: Pos, l: Link) {
  const to = grid.key(b)
  if (!transfers.has(to)) transfers.set(to, [])
  transfers.get(to)!.push({ from: grid.key(a), l })
}
for (const l of links) {
  if (l.kind !== 'up') connect(l.entry, l.exit, l)
  if (l.kind !== 'down') connect(l.exit, l.entry, l)
}
const fareEdges = new Uint8Array(grid.size)
for (const g of gates) {
  const center = grid.key(g)
  const step = g.axis === 'x' ? 1 : grid.width
  const stride = g.axis === 'x' ? grid.width : 1
  for (let j = (-g.lanes * pitch) | 0; j <= g.lanes * pitch; j++) {
    const i = center + j * stride
    for (const sign of [-1, 1])
      if (through(grid.point(i), grid.point(i + sign * step)) === g) {
        fareEdges[i] |= 1 << grid.offsets.indexOf(sign * step)
        fareEdges[i + sign * step] |= 1 << grid.offsets.indexOf(-sign * step)
      }
  }
}
function anchor(p: Pos) {
  if (!clear(p)) return -1
  const cell = grid.key(p)
  if (grid.free[cell] && line(p, grid.point(cell), 0.29)) return cell
  let best = -1,
    d = Infinity
  for (let z = -2; z <= 2; z++)
    for (let x = -2; x <= 2; x++) {
      const k = cell + z * grid.width + x,
        point = grid.point(k)
      if (!grid.free[k] || dist(p, point) >= d || !line(p, point, 0.29)) continue
      d = dist(p, point)
      best = k
    }
  return best
}

// Straighten the grid's short zigzags only if the player has extra clearance.
// Keep both sides of transfers, and the last approach to a gate, intact.
function straighten(path: Waypoint[]) {
  const result = [path[0]]
  let i = 0
  while (i < path.length - 1) {
    const a = path[i]
    let last = i + 1
    if (!a.passage && !a.gate) {
      let end = last
      while (
        end < path.length - 1 &&
        !path[end].gate &&
        !path[end].passage &&
        dist(a, path[end + 1]) < 16
      )
        end++
      if (path[end].gate) end--
      for (let j = end; j > last; j--) {
        const b = path[j]
        if (!clear(a, 0.36) || !clear(b, 0.36) || !line(a, b, 0.36)) continue
        if (!lower(a)) {
          let blocked = false
          for (const x of [-5.75, 5.75])
            for (const z of [-6, 6]) {
              const dx = b.x - a.x,
                dz = b.z - a.z
              const t = Math.min(
                1,
                Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)),
              )
              if (Math.hypot(x - a.x - t * dx, z - a.z - t * dz) < 0.68) blocked = true
            }
          if (blocked) continue
        }
        last = j
        break
      }
    }
    i = last
    result.push(path[i])
  }
  return result
}

// Reverse Dijkstra. Rebuild only on a destination/preference change. A route
// from a different gate or floor can be read directly from the same field.
export class Directions {
  readonly next = new Int32Array(grid.size)
  private readonly stepLink = new Map<number, Link>()
  private readonly goal: number
  readonly target: Place
  constructor(target: Place, liftFirst = false) {
    this.target = target
    this.next.fill(-1)
    this.goal = anchor(target)
    if (this.goal < 0) return
    const cost = new Int32Array(grid.size).fill(0x3fffffff)
    const heap: number[] = [],
      at = new Int32Array(grid.size).fill(-1)
    const push = (i: number) => {
      let slot = at[i]
      if (slot < 0) slot = heap.length
      while (slot) {
        const parent = (slot - 1) >> 1,
          k = heap[parent]
        if (cost[k] <= cost[i]) break
        heap[slot] = k
        at[k] = slot
        slot = parent
      }
      heap[slot] = i
      at[i] = slot
    }
    const pop = () => {
      const i = heap[0],
        tail = heap.pop()!
      at[i] = -1
      if (heap.length) {
        let slot = 0
        while (2 * slot + 1 < heap.length) {
          let child = 2 * slot + 1
          if (child + 1 < heap.length && cost[heap[child + 1]] < cost[heap[child]]) child++
          if (cost[heap[child]] >= cost[tail]) break
          heap[slot] = heap[child]
          at[heap[slot]] = slot
          slot = child
        }
        heap[slot] = tail
        at[tail] = slot
      }
      return i
    }
    cost[this.goal] = 0
    push(this.goal)
    while (heap.length) {
      const i = pop()
      for (let side = 0; side < 4; side++) {
        const k = i + grid.offsets[side]
        if (!grid.free[k] || cost[k] <= cost[i] + 1) continue
        // Discourage exiting and re-entering the paid area for a shortcut.
        const candidate = cost[i] + 1 + (fareEdges[i] & (1 << side) ? 180 : 0)
        if (candidate >= cost[k]) continue
        cost[k] = candidate
        this.next[k] = i
        this.stepLink.delete(k)
        push(k)
      }
      const passages = transfers.get(i)
      if (!passages) continue
      for (const { from: k, l } of passages) {
        const ride = l.lift
          ? liftFirst
            ? 6
            : 100
          : liftFirst
            ? 280
            : l.kind === 'down'
              ? 80
              : l.moving
                ? 18
                : 26
        if (cost[i] + ride >= cost[k]) continue
        cost[k] = cost[i] + ride
        this.next[k] = i
        this.stepLink.set(k, l)
        push(k)
      }
    }
  }
  from(p: Pos): Journey | undefined {
    if (inCoach(p)) {
      const platform = this.from(landing2)
      if (!platform) return
      const exit = [pt(p.x, p.z)]
      if (Math.abs(p.x - car.doorX) > 0.01) exit.push(pt(car.doorX, p.z))
      let distance = platform.distance + dist(exit.at(-1)!, landing2)
      if (exit.length > 1) distance += dist(exit[0], exit[1])
      return { points: [...exit, ...platform.points], distance }
    }
    if (p.stair) {
      const link = p.stair
      const s = progress(p, link)
      const options =
        link.kind === 'up'
          ? [link.entry]
          : link.kind === 'down'
            ? [link.exit]
            : [link.entry, link.exit]
      let best: Journey | undefined
      for (const endpoint of options) {
        const result = this.from(endpoint)
        if (!result) continue
        const distance = result.distance + Math.abs(s - (lower(endpoint) ? run : 0)) + 1.05
        if (!best || distance < best.distance)
          best = { distance, points: [{ ...pt(p.x, p.z), passage: link }, ...result.points] }
      }
      return best
    }
    let k = anchor(p)
    if (this.goal < 0 || k < 0) return
    let points: Waypoint[] = [pt(p.x, p.z)]
    let last = 0
    for (let i = 0; k !== this.goal && i < grid.size; i++) {
      const n = this.next[k]
      if (n < 0) return
      const passage = this.stepLink.get(k)
      if (passage) {
        const down = lower(grid.point(n))
        const source = down ? passage.entry : passage.exit
        const dest = down ? passage.exit : passage.entry
        // A landing may be off-grid by 25 cm. Preserve its snapped endpoint
        // when the diagonal into the exact mouth would clip a nearby bench.
        if (!line(points.at(-1)!, source, 0.29)) points.push(grid.point(k))
        points.push({ ...source, passage }, pt(dest.x, dest.z))
        last = 0
      } else {
        const gate =
          fareEdges[k] & (1 << grid.offsets.indexOf(n - k))
            ? through(grid.point(k), grid.point(n))
            : undefined
        if (last !== n - k || gate) {
          const here = grid.point(k)
          if (gate || dist(points.at(-1)!, here) > 0.04) points.push({ ...here, gate })
        }
        last = n - k
      }
      k = n
    }
    if (k !== this.goal) return
    const end = grid.point(k)
    if (dist(end, this.target) > 0.05 && dist(points.at(-1)!, end) > 0.04) points.push(end)
    points.push(pt(this.target.x, this.target.z))
    points = straighten(points)
    let distance = 0
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i]
      distance += a.passage ? (a.passage.lift ? 5.36 : 13.5) : dist(a, b)
    }
    return { points, distance }
  }
}

export function facility(l: Link) {
  return (l.lift ? 'エレベーター' : l.moving ? 'エスカレーター' : '階段') + ' ' + l.code
}
export class Guide {
  ghost?:Pos
  field?: Directions
  journey?: Journey
  liftFirst = false
  private last?: Pos
  private refresh = 0
  private sides = 0
  get target() {
    return this.field?.target
  }
  cancel() {
    this.field = undefined
    this.journey = undefined
    this.last = undefined
  }
  select(p: Place, sim: Station) {
    this.field = new Directions(p, this.liftFirst)
    this.last = undefined
    this.update(sim, true)
  }
  update(sim: Station, force = false) {
    if (!this.field) return
    const p = sim.player
    if (
      !p.stair &&
      !inCoach(p) &&
      dist(p, this.field.target) < 1.25 &&
      line(p, this.field.target, 0.29) &&
      !force
    ) {
      if (this.field.target.id === '2') sim.announce('2号線　乗車口に到着', 1.7)
      else sim.announce(placeName(this.field.target) + ' に到着', 3)
      sim.onSound(784, 0.18)
      this.cancel()
      return
    }
    if (
      !force &&
      this.last &&
      this.last.stair === p.stair &&
      lower(this.last) === lower(p) &&
      this.sides === sim.crossings &&
      sim.time >= this.refresh - 0.22 &&
      (sim.time < this.refresh || dist(this.last, p) < 0.17)
    )
      return
    this.journey = this.field.from(p)
    this.last = { ...pt(p.x, p.z), stair: p.stair }
    this.refresh = sim.time + 0.2
    this.sides = sim.crossings
  }
}
