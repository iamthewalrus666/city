// Station coordinates are in game metres, north is -z, east +x.
import { TrainStop, gate2, inCoach, landing2, car } from './station-train.ts'
import { Search } from './station-search.ts'
import { squares, skyCourt, districtProps, streetProps } from './district.ts'
export type Pos = { x: number; z: number; stair?: Link }
export type Person = Pos & {
  yaw: number
  walk: number
  stride: number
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
  { name: '北改札口', en: 'North', x: 0, z: -25, axis: 'z', sign: -1, lanes: 5 },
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
  [-23, -39],
  [-7, -39],
  [-7, -28.8],
  [49, -28.8],
  [49, -38],
  [64, -38],
  [64, -14],
  [49, -14],
  [49, -23.3],
  [32, -23.3],
  [32, -4],
  [18, -4],
  [18, 10],
  [36, 10],
  [36, 18],
  [49, 18],
  [49, 11],
  [64, 11],
  [64, 39],
  [58, 39],
  [58, 59],
  [8.9, 59],
  [8.9, 26],
  [4.2, 26],
  [4.2, 35],
  [-17, 35],
  [-17, 31],
  [-43, 31],
  [-43, 39],
  [-61, 39],
  [-61, 17],
  [-43, 17],
  [-43, 25],
  [-17, 25],
  [-17, 16],
  [-33, 16],
]
// The track continues south to Imazu. The Gardens deck runs east of platform 5.
export const viaduct = rect(6.55, 42.5, 4.7, 33)
export const publicWays = [
  ...squares,
  rect(-15, -33.9, 16, 10.2),
  rect(40.5, -26.05, 17, 5.5),
  rect(-6.4, 30, 21.2, 10),
  rect(-30, 28, 26, 6),
  rect(42.5, 22, 13, 8),
  rect(25.5, 39.5, 13, 27),
  rect(20.45, 56, 23.1, 6),
]
export const hall = [
  ...publicWays,
  rect(4.5, -21.4, 55, 14.8),
  rect(-0.5, -9, 65, 10),
  rect(-7.5, 3, 51, 14),
  rect(1.5, 13, 69, 6),
  rect(9.5, 20.5, 53, 9),
  rect(21.5, 25.5, 29, 1),
  rect(13.95, 39.5, 10.1, 27),
]
export const pillars = [-6.6, 6.6]
  .flatMap((x) => [-6, 6].map((z) => pt(x, z)))
  .concat(
    pt(-19, -8.02),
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
  outside: '南口　自由通路',
  northwest: '北西口　甲風園方面',
  1: '1　降車専用',
  4: '4　降車専用',
  12: '1・2　神戸三宮方面',
  34: '3・4　大阪梅田方面',
  67: '6・7　宝塚方面',
}
export type Line = keyof typeof platformNames
// Keep the two navigation grids disjoint, but render them in one continuous space.
export const floorHeight = 5.36,
  floorOffset = 95.7
export const arrivalWall = rect(5, -115.17, 70, 0.22)
export const lower = (p: Pos) => p.z < -60
export function zone(p: Pos): Line | 0 {
  if (!lower(p)) return 0
  if (p.z < -120.5 && p.x < -13) return 'northwest'
  if (p.z < arrivalWall.z) return 67
  if (p.z < -110) return 4
  if (p.z < -98) return 34
  if (p.z < -86) return 12
  return p.x > 27 || p.z > -75.6 ? 'outside' : 1
}
export function destination(l: Link) {
  if (l.line === 'outside')
    return ['J', '5', '6'].includes(l.code) ? '南西口　バスのりば' : '南東口　改札外'
  return platformNames[l.line]
}
export function areaName(p: Pos, inside = true) {
  const line = zone(p)
  if (line === 'outside')
    return p.x < 6 ? '南西口　駅前広場' : p.x < 19 ? '西宮北口南踏切' : '南東口　改札外'
  if (line === 67 && p.z < -124 && (p.x < -8 || p.x > 18))
    return (p.x < 0 ? '7' : '6') + '号線　降車側'
  if (line) return platformNames[line]
  if (p.x >= 49 && p.z < 0) return 'アクタ西宮　時計回廊'
  if (p.x <= -43) return '芸術文化センター　音楽広場'
  if (p.x >= 49 && p.z < 39) return 'ガーデンズ　噴水の庭'
  if (p.x >= 32 && p.z >= 39) return 'ガーデンズ　空中遊歩道'
  if (p.z < -29) return '北西口　甲風園方面'
  if (p.x > 32 && p.z < -20) return '北東口　アクタ方面'
  if (p.x < -17 && p.z > 24) return '芸術文化センター方面'
  if ((p.x >= 19 && p.z >= 26) || (p.x > 36 && p.z > 17) || p.z >= 53) return 'ガーデンズ方面'
  if (!inside) {
    // The public decks and the crossing link otherwise separate exits.
    // The last fare gate used may be on the other side of the station.
    const [north, south, east, southeast] = gates
    const gate = p.z < 0 ? north : p.x < viaduct.x ? south : p.z >= southeast.z ? southeast : east
    return '改札外　' + gate.name
  }
  if (p.z > 19) return '5号線　今津方面'
  return Math.hypot(p.x, p.z) < 8 ? 'カリヨンの鐘' : '2階　改札内'
}
export const plazas = [
  rect(-31, -129, 36, 16),
  rect(0, -68, 90, 14),
  rect(-10.6, -137.25, 3.8, 29.5),
  rect(20.6, -137.25, 3.8, 29.5),
]
export const plazaTrees = [
  pt(-46, -124),
  pt(-46, -134),
  pt(-41, -64),
  pt(-32, -67),
  pt(-34, -126),
  pt(-29, -133),
  pt(-18, -134),
  pt(-29, -70),
  pt(-21, -64),
  pt(31, -64),
  pt(42, -67),
  pt(23, -72),
]
export const crossingFences = [7.8, 15.7].flatMap((x) => [
  rect(x, -72.65, 0.25, 4.7),
  rect(x, -63.35, 0.25, 4.7),
])
export const decks = [
  rect(0, -91.15, 80, 6.3),
  rect(0, -104.6, 80, 6.8),
  rect(5, -116, 70, 9),
  rect(5, -137.25, 19, 29.5),
  rect(-6.5, -80, 67, 8),
  rect(36, -78.5, 18, 11),
  ...plazas,
  rect(5, -121.5, 35, 5),
]
export const flightSteps = 16,
  tread = 0.27,
  landing = 1.35,
  flight = flightSteps * tread
export const run = 2 * flight + landing
const opening = 6.2
export const escalatorSpeed = 1.45
export const beltPitch = run / (flightSteps * 2)
export function beltShift(l: Link, time: number) {
  return (((time * escalatorSpeed) % beltPitch) - beltPitch / 2) * (l.kind === 'up' ? -1 : 1)
}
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
    // Keep a walkable lane between the track 2 fence and the stairwell.
    d = moving || line === 12 ? 2.1 : 2.45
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
  link('E', 34, -9.1, -8.02, 1),
  link('O', 34, 8.65, -8.02, -1),
  link('F', 12, -9.1, 3.65, 1),
  link('P', 12, 8.65, 3.65, -1),
  link('D', 4, -4.75, -18.05, 1),
  link('N', 67, 13.45, -20.75, -1),
  link('G', 1, -9.2, 13.75, 1),
  link('Q', 1, 10.1, 13.75, -1),
  link('S', 'outside', 27.8, 13.75, -1),
  link('H', 'northwest', -11.7, -31.5, 1),
  link('J', 'outside', -5.1, 28.2, 1),
  link('4', 'northwest', -16.35, -36.3, 1, 'lift'),
  link('5', 'outside', -2.6, 32.45, 1, 'lift'),
  link('6', 'outside', 2.42, 26.95, 1, 'lift'),
  link('7', 'outside', 24.65, 23.55, 1, 'lift'),
  link('8', 'outside', 28.65, 29.65, -1, 'lift'),
  link('1', 34, -22.54, -8.02, 1, 'lift'),
  link('2', 12, -22.54, 3.65, 1, 'lift'),
  link('3', 67, -2.67, -20.75, -1, 'lift'),
  link('A', 34, -27.1, -8.02, 1, 'up'),
  link('B', 12, -27.1, 3.65, 1, 'up'),
  link('C', 1, -27.1, 13.75, 1, 'up'),
  link('D上', 67, -17.45, -20.75, 1, 'up'),
  link('I', 67, -15.4, -20.75, -1, 'up'),
  link('K', 67, 1.72, -20.75, -1, 'down'),
  link('R', 67, 26.4, -20.75, -1, 'up'),
]
export const flights = links.filter((l) => !l.lift)
export const lowerStairs = links.map((l) => l.base)
export function nearLink(p: Pos) {
  return p.stair
    ? undefined
    : links.find((l) => l.lift && dist(p, lower(p) ? l.exit : l.entry) < 1.45)
}
export const progress = (p: Pos, l: Link) => (l.lip - p.x) * l.dir
export function drop(l: Link, s: number) {
  const d = max(0, min(run, s))
  return l.moving
    ? (floorHeight * d) / run
    : (floorHeight * (min(flight, d) + max(0, d - flight - landing))) / (2 * flight)
}
// The camera and navigation follow the continuous ramp. Shoes stand on the
// actual horizontal tread, including the moving bank between the comb plates.
export function treadHeight(l: Link, s: number, time: number) {
  if (s <= 0 || s >= run) return -drop(l, s)
  if (l.moving) {
    if (s < 0.21) return 0
    if (s > run - 0.21) return -floorHeight
    const shift = beltShift(l, time)
    return -drop(l, (Math.floor((s - shift) / beltPitch) + 0.5) * beltPitch + shift)
  }
  if (s >= flight && s < flight + landing) return -floorHeight / 2
  const offset = s >= flight + landing ? landing : 0
  return -drop(l, offset + (Math.floor((s - offset) / tread) + 0.5) * tread)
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
  shop(-16.65, -8.02, 2.6, 2.8, 'W', 'モロゾフ', 'MOROZOFF', '#734630'),
  shop(-16.65, 3.65, 2.6, 2.8, 'W', 'ア・ラ・カンパーニュ', 'PATISSERIE', '#914836'),
  shop(-12.9, -15.15, 3.4, 2.7, 'S', '柿の葉すし', 'SUSHI', '#426247'),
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
  shop(-8.25, -122.4, 3.9, 2.6, 'S', '若菜そば', 'SOBA', '#6c452e'),
  shop(0, -121.9, 3.9, 3.5, 'S', 'おにぎり家一粒', 'RICE BALLS', '#5f4c36'),
  shop(9, -122.4, 4.6, 2.5, 'S', 'ローソン', 'LAWSON', '#1270a4'),
]
export const platformRestroom = rect(25.25, -119.7, 5.8, 1.6)
export const offices = [
  rect(5.1, -24.48, 2.35, 0.96),
  rect(16.75, 23, 2.45, 3.7),
  rect(13.15, -0.2, 9.3, 4.8),
  rect(15.85, 7.6, 3.8, 5.3),
  rect(-29.45, -2.1, 6.5, 5.5),
  rect(16.35, 3.575, 2.9, 2.75),
]
export const edges = [outline, skyCourt].flatMap((polygon) =>
  polygon.map(([x, z], i) => {
    const [xx, zz] = polygon[(i + 1) % polygon.length]
    return rect((x + xx) / 2, (z + zz) / 2, abs(xx - x) + 0.26, abs(zz - z) + 0.26)
  }),
)
export const barriers = [
  ...edges,
  rect(32, -24.15, 0.26, 1.7),
  rect(7, 22.5, 0.3, 7),
  rect(19, 37, 0.24, 22),
  rect(18.5, 26, 1, 0.32),
  rect(9.28, 37, 0.76, 22),
]
export const machines = gates.map((g) => {
  const p = along(g, (-g.lanes * pitch) / 2 - 0.8, 1.1)
  return rect(p.x, p.z, 0.89, 0.73)
})
export const platformColumns = Array.from({ length: 6 }, (_, i) => pt(16.9, 23 + i * 4.2))
export const lowerColumns = [-92, -104, -80]
  // Leave the line of sight to the track 2 signal clear of the middle pillar.
  .flatMap((z) => [-6, z === -92 ? 3.75 : 3, 23, 30, 36].map((x) => pt(x, z)))
  .concat(pt(-17, -118.6), pt(18, -118.6), pt(0, -126), pt(10, -126), pt(0, -139), pt(10, -139))
export const lowerBenches = [-92, -104, -80].flatMap((z) => [
  rect(-3, z, 3, 0.9),
  rect(6.3, z, 3, 0.9),
  rect(25, z, 3, 0.9),
])
export const amenities = [
  rect(6, -28.22, 4.86, 0.8),
  rect(-10.5, 34.46, 3.78, 0.78),
  rect(33, 25.52, 3.24, 0.8),
]
export const exitDivider = rect(27, -78.5, 0.32, 11)
export const bridgePiers = [6.15, 17.35].map((x) => rect(x, -73.1, 0.65, 0.65))
const downstairs = [
  ...streetProps,
  gate2,
  ...bridgePiers,
  exitDivider,
  arrivalWall,
  ...crossingFences,
  ...plazaTrees.map((t) => rect(t.x, t.z, 1.86, 1.86)),
  rect(38, -92, 0.16, 3.5),
  rect(38, -104, 0.16, 3.5),
  ...lowerShops,
  platformRestroom,
  ...lowerStairs,
  ...lowerBenches,
  ...lowerColumns.map((p) => rect(p.x, p.z, 0.6, 0.6)),
]
const tall = [
  ...districtProps,
  ...barriers,
  viaduct,
  ...amenities,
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
  if (
    lower(p) &&
    !decks.some((b) => abs(p.x - b.x) <= b.w / 2 + 0.07 && abs(p.z - b.z) <= b.d / 2 + 0.07)
  )
    return false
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
  const [lo, hi] =
    g.sign < 0 ? [-23, 32] : g.axis === 'x' ? [10, 26] : g.z > 30 ? [8.9, 19] : [-17, 7]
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
      (b) =>
        abs(p.x - b.x) <= b.w / 2 + (down ? -r : 0) && abs(p.z - b.z) <= b.d / 2 + (down ? -r : 0),
    )
  )
    return false
  return !(down ? downstairs : walls).some(
    (b) => abs(p.x - b.x) < b.w / 2 + r && abs(p.z - b.z) < b.d / 2 + r,
  )
}
function slide(p: Pos, x: number, z: number, train?: TrainStop) {
  if (clear(pt(p.x + x, p.z)) || train?.canPass(p.x + x, p.z)) p.x += x
  if (clear(pt(p.x, p.z + z)) || train?.canPass(p.x, p.z + z)) p.z += z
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
export function line(a: Pos, b: Pos, r = 0.26) {
  const n = Math.ceil(dist(a, b) * 5)
  for (let i = 1; i <= n; i++)
    if (!clear(pt(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n), r)) return false
  return true
}
// Both floors are static. Rasterize the same walk rectangles as clear() once,
// keeping one solid border so a four-neighbour search cannot wrap across rows.
const gridWidth = 272,
  xOrigin = gridWidth / 2,
  gridRows = 432,
  gridSize = gridWidth * gridRows
const gridKey = (p: Pos) => (round(p.z * 2) + 310) * gridWidth + round(p.x * 2) + xOrigin
const gridPoint = (i: number) =>
  pt(((i % gridWidth) - xOrigin) / 2, (Math.floor(i / gridWidth) - 310) / 2)
const cellFree = new Uint8Array(gridSize)
const visits = new Uint32Array(gridSize),
  previous = new Int32Array(gridSize),
  queue = new Int32Array(gridSize)
let generation = 0
function rasterize(objects: Rect[], padding: number, open: boolean) {
  for (const b of objects) {
    // Test with the exact same strict/inclusive comparisons as the movement code.
    const w = b.w / 2 + padding,
      d = b.d / 2 + padding
    for (let z = Math.floor((b.z - d) * 2); z <= Math.ceil((b.z + d) * 2); z++) {
      const dz = abs(z / 2 - b.z)
      if (open ? dz > d : dz >= d) continue
      const row = (z + 310) * gridWidth + xOrigin
      for (let x = Math.floor((b.x - w) * 2); x <= Math.ceil((b.x + w) * 2); x++) {
        const dx = abs(x / 2 - b.x)
        if (open ? dx <= w : dx < w) cellFree[row + x] = Number(open)
      }
    }
  }
}
rasterize(hall, 0, true)
rasterize(decks, -0.29, true)
rasterize(walls, 0.29, false)
rasterize(downstairs, 0.29, false)
const offsets = [1, -1, gridWidth, -gridWidth]
export const walkGrid = {
  width: gridWidth,
  size: gridSize,
  key: gridKey,
  point: gridPoint,
  free: cellFree,
  offsets,
}
export function walkCell(p: Pos) {
  return !!cellFree[gridKey(p)]
}
type Obstacle = Pos & { role?: Person['role'] }
function inPath(start: Pos, end: Pos, n: Obstacle) {
  if (n === end) return false
  const x = end.x - start.x,
    z = end.z - start.z
  const a = n.x - start.x,
    b = n.z - start.z
  const t = max(0, min(1, (a * x + b * z) / (x * x + z * z || 1)))
  return Math.hypot(a - t * x, b - t * z) < (n.role === 'seat' ? 0.82 : 0.71)
}
export function routeTo(start: Pos, end: Pos, people?: Obstacle[]) {
  if (line(start, end, 0.29) && !people?.some((n) => inPath(start, end, n)))
    return [pt(end.x, end.z)]
  const root = gridKey(start)
  if (root < 0 || root >= gridSize) return []
  if (++generation > 0xffffffff) {
    visits.fill(0)
    generation = 1
  }
  // Only the current responder search sees the passengers. The cached
  // floor plan, map directions and the next search remain untouched.
  if (people)
    for (const n of people) {
      if (n === end) continue
      const range = n.role === 'seat' ? 0.82 : 0.71
      const cx = round(n.x * 2),
        cz = round(n.z * 2)
      for (let x = cx - 2; x <= cx + 2; x++)
        for (let z = cz - 2; z <= cz + 2; z++)
          if ((x / 2 - n.x) ** 2 + (z / 2 - n.z) ** 2 < range ** 2)
            visits[(z + 310) * gridWidth + x + xOrigin] = generation
    }
  visits[root] = generation
  previous[root] = -1
  queue[0] = root
  let best = root,
    nearest = Infinity,
    length = 1
  for (let cursor = 0; cursor < length; cursor++) {
    const here = queue[cursor]
    const dx = ((here % gridWidth) - xOrigin) / 2 - end.x,
      dz = (Math.floor(here / gridWidth) - 310) / 2 - end.z
    const ds = dx * dx + dz * dz
    if (ds < nearest) {
      best = here
      nearest = ds
    }
    if (ds < 0.45 * 0.45) break
    for (let j = 0; j < 4; j++) {
      const next = here + offsets[j]
      if (!cellFree[next] || visits[next] === generation) continue
      visits[next] = generation
      previous[next] = here
      queue[length++] = next
    }
  }
  const path: Pos[] = []
  let last = 0
  for (let i = best; i !== root; i = previous[i]) {
    const direction = i - previous[i]
    if (direction !== last) path.push(gridPoint(i))
    last = direction
  }
  const route = path.reverse()
  if (route.length && cellFree[root] && !line(start, route[0], 0.29)) route.unshift(gridPoint(root))
  return route
}
const person = (p: Pos, role: Person['role'], yaw = 0): Person => ({
  ...p,
  role,
  yaw,
  walk: 0,
  stride: 0,
  phone: role === 'seat' || role === 'lean',
  hit: 0,
  goal: { ...p },
  home: { ...p },
  wait: 0,
})
const walkers = [pt(-5, -9), pt(4.8, -10), pt(-5, 9), pt(6, 10)]
export const kickDuration = 0.65,
  kickContact = 0.27
export function stepLength(speed: number) {
  // Lengthen the stride at sprint speed instead of cycling the legs nine times per second.
  if (speed > 4.3) return 1.1 + 0.7 * min(1, (speed - 4.3) / 5.7)
  return 0.62 + 0.48 * min(1, max(0, (speed - 1.12) / 3.18))
}
export class Station {
  train = new TrainStop()
  player: Pos & { yaw: number; walk: number } = { ...spawn, yaw: 0, walk: 0 }
  camera = 0
  pitch = defaultPitch
  time = 0
  passengers = [
    ...walkers.map((p) => person(p, 'walk')),
    ...seats.map((p) =>
      person(pt(p.x, p.z + Math.sign(p.z) * 0.39), 'seat', p.z < 0 ? 0 : Math.PI),
    ),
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
  kick = 0
  kickTarget?: Person
  impact?: ReturnType<typeof worldPoint>
  impactTime = 0
  arrestTime = 0
  // Consecutive hits on the same responder within a short window. The
  // first hit keeps its full stun; repeats decay below the punch cooldown
  // so spamming attacks can delay staff/police but never freeze them.
  private stunChain = new WeakMap<Person, { count: number; at: number }>()
  search = new Search({ lower, clear: cameraClear, line })
  get canHide() {
    return (
      this.phase === 'pursuit' &&
      !!this.officer &&
      this.kick <= 0 &&
      this.punch <= 0 &&
      !this.train.returning &&
      this.search.canHide(this.officer, this.player)
    )
  }
  hide() {
    if (!this.canHide || !this.search.hide(this.officer!, this.player)) return false
    this.planned = undefined
    this.arrestTime = 0
    this.announce('身を隠した　動くと見つかります', 1.6)
    this.onSound(330, 0.16)
    return true
  }
  private unhide() {
    if (!this.search.hiding) return
    this.search.cancel()
    this.planned = undefined
    this.announce('物陰から出た', 1.2)
  }
  private escape() {
    this.phase = 'calm'
    this.staff = this.victim = this.officer = undefined
    this.route = []
    this.replan = this.stalled = this.timer = this.arrestTime = this.reportAt = 0
    this.planned = undefined
    this.search = new Search({ lower, clear: cameraClear, line })
    this.announce('捜索終了　逃げ切った', 3.4)
    this.onSound(823, 0.23)
  }
  stride = 0
  stamina = 100
  pinColor = 0
  sprinting = false
  exhausted = false
  private rest = 0
  recover(amount: number) {
    this.stamina = min(100, this.stamina + amount)
    if (this.stamina >= 28) this.exhausted = false
  }
  inside = true
  crossings = 0
  lastGate = ''
  message = ''
  ttl = 0
  flash = 0
  route: Pos[] = []
  replan = 0
  private planned?: Pos
  private stalled = 0
  routeMs = 0
  routeCount = 0
  private planRoute(start: Pos, target: Pos) {
    const begin = performance.now()
    // Keep the player clear when replanning around a passing pedestrian.
    // Relax this only at a dead end to avoid blocking the incident forever.
    const avoidPlayer =
      start === this.staff &&
      !this.player.stair &&
      !lower(this.player) &&
      (this.stalled <= 0.24 || this.route.length > 0)
    const crowd = avoidPlayer ? [...this.passengers, this.player] : this.passengers
    this.route = routeTo(start, target, lower(start) ? undefined : crowd)
    this.routeMs += performance.now() - begin
    this.routeCount++
    this.planned = pt(target.x, target.z)
    this.stalled = 0
  }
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
    if (!l || this.phase === 'caught' || this.kick > 0) return false
    this.unhide()
    const down = !lower(p)
    Object.assign(p, down ? l.exit : l.entry)
    p.walk = 0
    p.yaw = ((down ? l.dir : -l.dir) * Math.PI) / 2
    this.camera = p.yaw
    this.pitch = defaultPitch
    this.lastLink = l
    this.replan = 0
    this.announce(
      down ? '1F　' + destination(l) : this.inside ? '2F　中央コンコース' : '2F　改札外',
    )
    this.onSound(down ? 490 : 660, 0.15)
    return true
  }
  reset() {
    const { onSound, random } = this
    Object.assign(this, new Station(), { onSound, random })
  }
  private canHit(n: Person, range: number) {
    const p = this.player
    if (dist(p, n) >= range || inCoach(p)) return false
    if (p.stair || n.stair) {
      // Floors overlap in plan view. Only the same flight has a clear reach.
      if (p.stair !== n.stair) return false
      const dy = worldPoint(p).y - worldPoint(n).y
      return Math.hypot(p.x - n.x, dy, p.z - n.z) < range
    }
    return lower(p) === lower(n) && line(p, n, 0.04)
  }
  target(range: number) {
    // Responders often stand next to the original passenger.
    if (this.officer && this.canHit(this.officer, range)) return this.officer
    if (this.staff && this.canHit(this.staff, range)) return this.staff
    const p = this.player
    return this.passengers
      .filter((n) => this.canHit(n, range))
      .sort((a, b) => dist(a, p) - dist(b, p))[0]
  }
  startKick() {
    if (this.phase === 'caught' || this.train.returning || this.kick > 0 || this.punch > 0) return
    this.unhide()
    this.kick = kickDuration
    const n = (this.kickTarget = this.target(1.92))
    if (n) this.player.yaw = atan2(this.player.x - n.x, this.player.z - n.z)
    this.onSound(185, 0.08)
  }
  strike() {
    if (this.phase === 'caught' || this.train.returning || this.punch > 0 || this.kick > 0) return
    this.unhide()
    this.punch = 0.38
    this.onSound(215, 0.07)
    const n = this.target(1.65)
    if (n) this.hit(n, false)
  }
  private hit(n: Person, leg: boolean) {
    this.search.hit(this.player)
    this.player.yaw = atan2(this.player.x - n.x, this.player.z - n.z)
    const responder = n === this.staff || n === this.officer
    let chain = 1
    if (responder) {
      const prev = this.stunChain.get(n)
      chain = prev && this.time - prev.at <= 2.5 ? prev.count + 1 : 1
      this.stunChain.set(n, { count: chain, at: this.time })
    }
    n.hit = responder
      ? max(0.12, (leg ? 1.05 : 0.75) * 0.55 ** (chain - 1))
      : leg
        ? 1.9
        : 1.6
    n.phone = false
    this.impact = worldPoint(n)
    this.impact.y += n.role === 'seat' ? 1.05 : 1.24
    this.impactTime = 0.19
    this.flash = leg ? 0.17 : 0.12
    this.onSound(leg ? 72 : 92, 0.13)
    if (responder) {
      n.walk = 0
      n.yaw = atan2(n.x - this.player.x, n.z - this.player.z)
      // Only the first hit in a chain fully resets the arrest timer.
      // Repeats merely shave it, so the gaps between decayed stuns let
      // the timer reach the capture threshold despite continued punching.
      if (n === this.officer)
        this.arrestTime = chain === 1 ? 0 : max(0, this.arrestTime - 0.05)
      this.announce(n === this.officer ? '警察官がひるんだ' : '駅員がひるんだ', n.hit)
      return
    }
    if (this.phase !== 'calm') return
    this.phase = 'responding'
    this.victim = n
    const desk = dist(n, pt(5.1, -23.37)) < dist(n, pt(14.6, 21)) ? pt(5.1, -23.37) : pt(14.6, 21)
    this.staff = person(desk, 'staff')
    this.planRoute(this.staff, n)
    this.announce('駅員が向かっています')
  }
  advance(p: Person, dt: number, speed: number) {
    const goal = this.route[0]
    if (!goal) {
      p.walk = 0
      this.stalled += dt
      return
    }
    const d = dist(p, goal)
    if (d < 0.001) {
      this.route.shift()
      return
    }
    p.yaw = atan2(p.x - goal.x, p.z - goal.z)
    // A walker can enter an already planned path. Brake before contact
    // and slide past their shoulder until the next local detour is ready.
    let factor = 1
    if (!lower(p))
      for (const n of this.passengers) {
        const x = n.x - p.x,
          z = n.z - p.z
        if (abs(x) > 1.65 || abs(z) > 1.65 || x * (goal.x - p.x) + z * (goal.z - p.z) <= 0) continue
        factor = min(factor, max(0.34, Math.hypot(x, z) - 0.53))
      }
    const step = min(d, speed * factor * dt)
    const x = p.x,
      z = p.z
    walkInCrowd(p, -sin(p.yaw) * step, -cos(p.yaw) * step, this.passengers)
    p.walk = Math.hypot(p.x - x, p.z - z) / max(dt, 1e-5)
    const left = dist(p, goal)
    this.stalled = left >= d - 0.0001 ? this.stalled + dt : 0
    if (left < 0.001) this.route.shift()
  }
  incident(dt: number) {
    if (!this.staff || !this.victim) return
    this.staff.hit = max(0, this.staff.hit - dt)
    this.staff.phone = !this.staff.hit && (this.phase === 'reporting' || this.phase === 'called')
    this.timer -= dt
    if (this.phase === 'responding') {
      if (this.staff.hit > 0) return
      if (this.stalled > 0.24) this.planRoute(this.staff, this.victim)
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
        this.player.stair?.entry ??
        (lower(this.player) ? (this.lastLink?.entry ?? spawn) : this.player)
      entries.sort((a, b) => dist(a, target) - dist(b, target))
      this.officer = person(entries[0], 'police')
      this.officer.yaw = atan2(this.officer.x - target.x, this.officer.z - target.z)
      this.planned = undefined
      this.phase = 'pursuit'
      this.staff.phone = false
      this.search.observe(this.officer, this.player, 0)
      this.onSound(710, 0.35)
      this.announce('警察官「止まりなさい！」')
    } else if (this.phase === 'pursuit' && this.officer) {
      const o = this.officer
      o.hit = max(0, o.hit - dt)
      if (o.hit > 0) {
        this.search.observe(o, this.player, dt)
        return
      }
      const p = this.search.target(o, this.player, dt)
      this.replan -= dt
      const targetLine = p.stair?.line ?? zone(p)
      const current = zone(o)
      if (this.arrestTime > 0 && this.canHit(o, 1.03)) {
        o.walk = 0
        o.yaw = atan2(o.x - p.x, o.z - p.z)
      } else if (o.stair) {
        // On a flight the officer can turn around if the player doubles back.
        const l = o.stair
        const direction =
          p.stair === l ? Math.sign(p.x - o.x) : targetLine === l.line ? -l.dir : l.dir
        o.walk = this.search.speed
        o.yaw = (-direction * Math.PI) / 2
        onSteps(
          o,
          direction * dt * o.walk,
          p.stair === l ? max(-dt * 2, min(dt * 2, p.z - o.z)) : 0,
          dt,
        )
        this.replan = 0
      } else {
        const crossing = current !== targetLine || p.stair !== undefined
        // The car is outside the static routing grid. Wait on the platform.
        let target: Pos = inCoach(p) ? landing2 : p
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
          o.walk = this.search.speed
          const direction = current ? passage.dir : -passage.dir
          o.yaw = (-direction * Math.PI) / 2
          const dx = direction * dt * o.walk
          if (!onSteps(o, dx, 0, dt)) slide(o, dx, 0)
          this.replan = 0
        } else {
          if (
            !this.planned ||
            lower(this.planned) !== lower(target) ||
            (this.replan <= 0 &&
              (dist(this.planned, target) > 0.8 || this.stalled > 0.24 || !this.route.length))
          ) {
            this.planRoute(o, target)
            this.replan = 0.25
          }
          this.advance(o, dt, this.search.speed)
        }
      }
      const hidden = this.search.hiding
      const player = this.player
      this.search.observe(o, player, dt)
      if (hidden && !this.search.hiding) this.planned = undefined
      if (this.search.hiding && this.search.left <= 0) {
        this.escape()
        return
      }
      const a = worldPoint(o),
        b = worldPoint(player)
      const near = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1.2
      // Mirror canHit exactly (same flight on stairs, same 0.04 line
      // radius on the flat): anywhere the player can land a punch, the
      // officer can also make the arrest, and nowhere else.
      const touching =
        near &&
        !inCoach(player) &&
        (player.stair || o.stair ? player.stair === o.stair : line(o, player, 0.04))
      // Give the player time to react and let an ongoing kick reach contact.
      this.arrestTime = touching ? this.arrestTime + dt : 0
      if (this.arrestTime >= 0.32 && this.kickTarget !== o) {
        this.phase = 'caught'
        this.timer = 3
        this.officer.walk = this.player.walk = 0
        this.announce('身柄を確保されました　時計台に戻ります', 3)
      }
    } else if (this.phase === 'caught' && this.timer <= 0) this.reset()
  }
  step(dt: number, forward: number, side: number, sprint = false, recovery = 1) {
    // Movement uses destination-only collision tests, so a single large
    // step (sprint at dt=0.15 moves 1.5 m) could jump clean over a wall
    // or gate divider. Subdivide here instead of trusting every caller,
    // and clamp pathological frame gaps rather than spiralling.
    const total = min(max(dt, 0), 0.25)
    const steps = max(1, Math.ceil(total / (1 / 60)))
    for (let i = 0; i < steps; i++) this.stepOnce(total / steps, forward, side, sprint, recovery)
  }
  private stepOnce(dt: number, forward: number, side: number, sprint = false, recovery = 1) {
    if (forward || side) this.unhide()
    this.time += dt
    const trainEvent = this.train.advance(dt, this.player)
    if (trainEvent === 'return') {
      this.kick = this.punch = 0
      this.kickTarget = undefined
    }
    if (trainEvent === 'returned') this.announce('発車前にホームへ戻りました', 2.4)
    if (trainEvent && zone(this.player) === 12 && Math.abs(this.player.x - car.doorX) < 12)
      this.onSound(trainEvent === 'warning' ? 744 : 554, 0.19)
    this.ttl -= dt
    this.flash -= dt
    this.punch -= dt
    this.impactTime -= dt
    const before = this.kick
    this.kick = max(0, this.kick - dt)
    if (
      this.phase !== 'caught' &&
      before > kickDuration - kickContact &&
      this.kick <= kickDuration - kickContact
    ) {
      let n = this.kickTarget
      this.kickTarget = undefined
      this.onSound(348, 0.09)
      // A responder can run into an otherwise empty kick during windup.
      // Don't spin around to hit someone approaching from behind.
      if (!n) {
        const p = this.player
        n = [this.officer, this.staff].find(
          (r) =>
            r &&
            this.canHit(r, 1.76) &&
            (p.x - r.x) * sin(p.yaw) + (p.z - r.z) * cos(p.yaw) > 0.6 * dist(p, r),
        )
      }
      if (n && this.canHit(n, 1.76)) this.hit(n, true)
      else if (n && n === this.officer)
        // A whiffed kick at the officer must not hand back a fully
        // charged arrest timer: cap it at half the capture threshold
        // so there is always a reaction window after the miss.
        this.arrestTime = min(this.arrestTime, 0.16)
    }
    if (this.phase === 'caught') {
      this.incident(dt)
      return
    }
    const p = this.player,
      origin = pt(p.x, p.z)
    const input = Math.hypot(forward, side)
    const boost =
      sprint &&
      input > 0.35 &&
      !p.stair &&
      !this.exhausted &&
      this.kick <= 0 &&
      this.punch <= 0 &&
      !inCoach(p) &&
      !this.train.returning &&
      !(zone(p) === 12 && abs(p.x - car.doorX) < 1.6 && p.z < car.screen + 1.7)
    const limit = boost ? 10 : 4.3
    const speed = limit / max(1, input)
    let dx = (side * cos(this.camera) - forward * sin(this.camera)) * speed
    let dz = -(forward * cos(this.camera) + side * sin(this.camera)) * speed
    if (this.train.returning) {
      const v = this.train.guideOut(p, dt)
      dx = v.x
      dz = v.z
    } else if (
      this.train.open &&
      abs(p.x - car.doorX) < car.doorHalf &&
      abs(p.z - car.screen) < 1.85 &&
      (p.z - car.screen) * dz < 0 &&
      abs(dx) < 0.35 * abs(dz)
    ) {
      // Follow a straight approach to the lit entrance, just like a fare gate.
      const correction = car.doorX - p.x
      dx += Math.sign(correction) * min(abs(dz) * 0.62, abs(correction) * 9)
    }
    // Ease into the nearest lane when approaching head-on. Keep lateral input free.
    if (!lower(p) && !p.stair)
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
    if (this.kick > 0.12 && !p.stair) {
      const n = this.kickTarget
      const follow = n && dist(p, n) > 1.03 ? min(3.8, (dist(p, n) - 1.03) * 12) : 0
      dx = -sin(p.yaw) * follow
      dz = -cos(p.yaw) * follow
    }
    const magnitude = Math.hypot(dx, dz)
    if (magnitude > limit) {
      dx *= limit / magnitude
      dz *= limit / magnitude
    }
    p.walk = min(limit, magnitude)
    if (p.walk > 0.1 && this.punch < 0.15 && this.kick <= 0.12) p.yaw = atan2(-dx, -dz)
    const stair = p.stair
    if ((p.stair || !this.kickTarget) && onSteps(p, dx * dt, dz * dt, dt)) {
      if (p.stair?.moving) p.yaw = (-(p.stair.kind === 'up' ? 1 : -1) * p.stair.dir * Math.PI) / 2
      if (stair && !p.stair) {
        this.lastLink = stair
        this.replan = 0
      }
    } else if (lower(p)) slide(p, dx * dt, dz * dt, this.train)
    else walkInCrowd(p, dx * dt, dz * dt, this.passengers)
    const ride = p.stair ?? stair
    const belt = ride?.moving ? (ride.kind === 'up' ? 1 : -1) * ride.dir * escalatorSpeed * dt : 0
    const travelled = Math.hypot(
      p.x - origin.x - belt,
      p.z - origin.z + (lower(p) ? floorOffset : 0) - (lower(origin) ? floorOffset : 0),
    )
    p.walk = min(p.walk, travelled / max(0.00001, dt))
    this.sprinting = boost && !ride && p.walk > 2
    this.rest = max(0, this.rest - dt)
    if (this.sprinting) {
      this.rest = 0.56
      this.stamina = max(0, this.stamina - 17.5 * dt)
      if (this.stamina <= 0) this.exhausted = true
    } else if (!this.rest) this.recover(15 * recovery * dt)
    this.stride += (p.walk * dt) / stepLength(p.walk)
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
          const target = pt(
            n.home.x + (this.random() - 0.5) * 7,
            n.home.z + (this.random() - 0.5) * 7,
          )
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
          (this.staff && dist(lookAhead, this.staff) < 0.72) ||
          (this.officer && dist(lookAhead, this.officer) < 0.72) ||
          this.passengers.some((other) => other !== n && dist(lookAhead, other) < 0.62)
        ) {
          n.walk = 0
          n.goal = pt(n.x, n.z)
          n.yaw = atan2(n.x - p.x, n.z - p.z)
        } else {
          const x = n.x,
            z = n.z
          slide(n, -sin(n.yaw) * dt * n.walk, -cos(n.yaw) * dt * n.walk)
          n.stride += Math.hypot(n.x - x, n.z - z) / stepLength(n.walk)
        }
      }
    }
    const responder = this.officer ?? this.staff
    const beforeMove = responder && worldPoint(responder)
    this.incident(dt)
    if (responder && beforeMove) {
      const afterMove = worldPoint(responder)
      const distance = Math.hypot(afterMove.x - beforeMove.x, afterMove.z - beforeMove.z)
      responder.stride += distance / stepLength(responder.walk)
    }
  }
}
