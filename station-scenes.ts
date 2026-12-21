import { type Station, type Pos, cameraClear, dist, lower, plazaTrees } from './station.ts'
import { car, inCoach } from './station-train.ts'
import type { Place } from './station-routes.ts'
import { books, fountain, piano } from './district.ts'
export const eye = 1.55
export const printReward = 260
// Coordinates are in the same floor-local metres as the guide. Only the final
// stretch inside the photographed object's own footprint may be occluded.
function scene(
  id: string,
  title: string,
  hint: string,
  x: number,
  z: number,
  y: number,
  radius: number,
  u: number,
  v: number,
  max = 12,
) {
  const point: Place = {
    id: 'photo-' + id,
    name: title,
    detail: hint,
    x: u,
    z: v,
    group: 'city',
    badge: '写',
  }
  return { id, title, hint, x, z, y, radius, point, max }
}
export const scenes = [
  scene(
    'bell',
    'カリヨンの鐘',
    '中央の広場で少し上を向き、鐘の上にある時計の文字盤を狙おう。',
    0,
    0,
    3.84,
    1.23,
    0,
    6.25,
  ),
  scene(
    'clock',
    '時計回廊',
    'アクタへ続くデッキから東へ。天井につり下がった大時計を見上げよう。',
    53,
    -26,
    4.49,
    0.34,
    45,
    -26,
  ),
  scene(
    'books',
    '街の本棚',
    'アクタの時計をくぐった右手。色とりどりの本と赤い看板を一枚に。',
    books.x,
    books.z,
    1.24,
    2.79,
    51.5,
    -23.5,
    9,
  ),
  scene(
    'garden',
    '噴水の庭',
    'ガーデンズの屋根の下から南東へ。水しぶきの中心を捉えよう。',
    fountain.x,
    fountain.z,
    1.43,
    3.21,
    52,
    19,
  ),
  scene(
    'piano',
    '開演を待つピアノ',
    '音楽広場の東側から、西を向いて鍵盤と大きなふたを構図に入れよう。',
    piano.x,
    piano.z,
    1.49,
    3.63,
    -46,
    30,
  ),
  scene(
    'crossing',
    '南踏切の警報機',
    '踏切の西側から北東へ。黄と黒のしま模様をたどって一対の赤いランプまで。',
    7.8,
    -70.61,
    2.48,
    0.57,
    3.5,
    -68,
    10,
  ),
  scene(
    'taxi',
    '北口の車寄せ',
    '北西口の広場で木の右側へ。北西に向き、ひさしから下がる深緑のタクシーのりばの文字を探そう。',
    -28,
    -135.69,
    2.93,
    0.36,
    -24.3,
    -133.8,
  ),
  scene(
    'train',
    'えんじ色の列車',
    '2号線ホームから北へ。停車中の電車の緑のランプが点灯し、ドアが開くまで待とう。',
    car.doorX,
    car.z + car.halfWidth,
    2.05,
    0.79,
    car.doorX,
    -89.8,
    7,
  ),
]
export type Subject = (typeof scenes)[number]
export const invalidPoint = (sim: Station) =>
  !!sim.player.stair ||
  inCoach(sim.player) ||
  sim.train.returning ||
  sim.phase !== 'calm' ||
  sim.kick > 0 ||
  sim.punch > 0
export function aim(from: Pos, s: Subject) {
  return { yaw: Math.atan2(from.x - s.x, from.z - s.z), tilt: Math.atan2(s.y - eye, dist(from, s)) }
}
export function visible(from: Pos, s: Subject) {
  if (lower(from) !== lower(s) || from.stair || inCoach(from)) return false
  const d = dist(s, from)
  for (let i = 0.06; i < d - s.radius; i += 0.095) {
    const t = i / d
    const p = { x: from.x + (s.x - from.x) * t, z: from.z + (s.z - from.z) * t },
      y = eye + (s.y - eye) * t
    if (!cameraClear(p, y)) return false
    if (s.id === 'taxi' && y > 2.1 && plazaTrees.some((tree) => dist(tree, p) < 2.32)) return false
  }
  return true
}
export const lens = (zoom: number) => 2 * Math.atan(Math.tan(Math.PI / 6) / zoom)
export const frameWidth = 0.34,
  frameHeight = 0.26
export type View = { yaw: number; tilt: number; zoom: number; aspect: number }
export function frame(sim: Station, s: Subject, view: View, tolerance = 1) {
  const p = sim.player,
    d = dist(p, s)
  if (invalidPoint(sim)) return '安全な場所で撮影しよう'
  if (lower(p) !== lower(s)) return (lower(s) ? '1F' : '2F') + ' の撮影地点へ'
  if (d > s.max) return '写真帳から撮影地点へ案内できます'
  if (d < Math.max(2.35, s.radius + 0.6)) return 'もう少し離れよう'
  if (!visible(p, s)) return '物陰から出てみよう'
  if (s.id === 'train' && (!sim.train.aligned || !sim.train.open))
    return '列車のドアが開くまで待とう'
  // Same camera basis and projection as THREE.PerspectiveCamera. Tolerance
  // matches the on-screen bracket in vmin, including portrait viewports.
  const { yaw, tilt, aspect, zoom } = view,
    dx = s.x - p.x,
    dz = s.z - p.z,
    h = s.y - eye
  const horizontal = -dx * Math.sin(yaw) - dz * Math.cos(yaw)
  const side = dx * Math.cos(yaw) - dz * Math.sin(yaw)
  const up = h * Math.cos(tilt) - horizontal * Math.sin(tilt)
  const depth = horizontal * Math.cos(tilt) + h * Math.sin(tilt)
  const extent = depth * Math.tan(lens(zoom) / 2) * Math.min(1, aspect) * tolerance
  const right = side > 0 ? '右 →' : '← 左'
  if (depth <= 0 || Math.abs(side) > extent * frameWidth) return right
  if (Math.abs(up) > extent * frameHeight) return up > 0 ? '上 ↑' : '下 ↓'
  return ''
}
