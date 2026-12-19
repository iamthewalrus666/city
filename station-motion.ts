import { drop, progress, stepLength, tread, treadHeight, type Pos } from './station.ts'

const { abs, min, max, sqrt, sin, cos, PI, sign, round } = Math
export const thighLength = 0.39,
  shinLength = 0.402,
  sole = 0.061
const reach = thighLength + shinLength - 0.001
const smooth = (x: number) => x * x * (3 - 2 * x)
export type Foot = {
  x: number
  forward: number
  ground: number
  lift: number
  roll: number
}
export function foot(): Foot {
  return { x: 0, forward: 0, ground: 0, lift: 0, roll: 0 }
}

// Return the highest reachable hip, in model space. Feet stay in world
// metres until the final solve, so different actor heights share one floor.
export function plant(
  out: Foot,
  p: Pos,
  scale: number,
  yaw: number,
  time: number,
  side: number,
  stride: number,
  speed: number,
  weight: number,
  sprint: number,
) {
  const l = p.stair
  const axis = l ? sin(yaw) * l.dir : 0
  const s = l ? progress(p, l) : 0
  out.x = side * 0.088
  const offset = l ? -l.dir * cos(yaw) * out.x * scale : 0
  // On a flight, alternate between actual tread centres. Walking back up
  // simply reverses the same curve. A stopped rider never cycles their feet.
  const flight = l && !l.moving && abs(axis) > 0.87
  const step = flight ? 2 * tread : l ? 0.52 : stepLength(speed)
  const q = (flight ? (s - tread / 2) / step : stride) + (side > 0 ? 1 : 0)
  const delta = (q - 2 * round(q / 2)) * step
  const half = min(l ? 0.17 : 0.252, step * 0.46)
  const swing = max(0, (abs(delta) - half) / (step - half))
  const arc = sin((swing * PI) / 2)
  const distance = sign(delta) * 2 * step * smooth(swing / 2) - delta
  let forward = flight ? (distance - offset) / axis : distance
  forward *= weight
  const contact = s + offset + axis * forward
  out.forward = forward / scale
  out.ground = l ? treadHeight(l, contact, time) : 0
  out.lift = arc * (l ? 0.22 : 0.082 + 0.181 * sprint) * weight
  out.roll = -arc * (l ? 0.08 : 0.18 + 0.58 * sprint) * weight
  if (l && swing) {
    // Follow a smooth arc across the nosings instead of jumping by one
    // riser mid-swing. Keep the interpolated sole clear of the higher tread.
    out.lift = max(0, out.lift - (drop(l, contact) + out.ground) * weight * min(1, arc * 6))
  }
  if (l) out.ground += drop(l, s)
  const height = (out.ground + out.lift) / scale
  return height + sole + sqrt(max(0, reach * reach - out.forward * out.forward))
}

export function bend(foot: Foot, hip: number, scale: number) {
  const down = hip - sole - (foot.ground + foot.lift) / scale
  const sq = down * down + foot.forward * foot.forward
  const angle = Math.acos(
    max(-1, min(1, (sq - thighLength ** 2 - shinLength ** 2) / (2 * thighLength * shinLength))),
  )
  const upper =
    Math.atan2(foot.forward, down) +
    Math.atan2(shinLength * sin(angle), thighLength + shinLength * cos(angle))
  return { upper, knee: -angle, ankle: foot.roll - upper + angle }
}
