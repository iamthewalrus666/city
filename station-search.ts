import type { Person, Pos } from './station.ts'
import { inCoach } from './station-train.ts'

// Supply the station's own physical tests to the search. This module does
// not need to know the route grid or alter it while an officer is tracking.
type Geometry = {
  lower: (p: Pos) => boolean
  clear: (p: Pos, y: number) => boolean
  line: (a: Pos, b: Pos, r: number) => boolean
}
const { sin, cos, hypot, max } = Math
const copy = (p: Pos) => ({ x: p.x, z: p.z })
const distance = (a: Pos, b: Pos) => hypot(a.x - b.x, a.z - b.z)
export const searchSeconds = [0, 6, 8, 10],
  captureCost = [0, 140, 240, 360]
export const sightAngle = 1.16
export class Search {
  private geometry: Geometry
  constructor(geometry: Geometry) {
    this.geometry = geometry
  }
  level = 0
  seen = false
  lostFor = 0
  foundFor = 0
  lastSeen?: Pos
  private trace?: Pos
  private refresh = 0
  private anchor?: Pos
  private sweep?: Pos
  private sweepIn = 0
  private side = 1
  hiding?: Pos
  left = 0
  get speed() {
    return 5.5 + 0.22 * (this.level - 1)
  }
  get fee() {
    return captureCost[this.level]
  }
  get duration() {
    return searchSeconds[this.level]
  }
  get range() {
    return 18 + this.level * 3
  }
  hit(p: Pos) {
    this.level = Math.min(3, this.level + 1)
    this.cancel()
    if (!p.stair) this.lastSeen = copy(p)
  }
  // A wall must block sight at eye level. A low bench, the transparent
  // ticket gates, or merely standing behind the officer is not cover.
  private blocked(o: Pos, p: Pos) {
    if (o.stair || p.stair) return o.stair !== p.stair
    if (this.geometry.lower(o) !== this.geometry.lower(p)) return true
    const n = Math.ceil(distance(o, p) / 0.28)
    for (let i = 1; i < n; i++) {
      const u = i / n
      if (!this.geometry.clear({ x: o.x + (p.x - o.x) * u, z: o.z + (p.z - o.z) * u }, 1.53))
        return true
    }
    return false
  }
  canSee(o: Person, p: Pos) {
    if (o.hit > 0 || inCoach(p)) return false
    // Same flight is not omniscience: a full stair run is about 10 m,
    // so cap sight on stairs well inside the flat-ground range. The
    // officer still pathfinds to the player's stair via target().
    if (o.stair || p.stair)
      return o.stair === p.stair && distance(o, p) <= Math.min(this.range, 8)
    const d = distance(o, p)
    if (d > this.range) return false
    if (d > 3.7 && (o.x - p.x) * sin(o.yaw) + (o.z - p.z) * cos(o.yaw) < d * cos(sightAngle))
      return false
    return !this.blocked(o, p)
  }
  canHide(o: Person, p: Pos) {
    return (
      !this.hiding &&
      !o.stair &&
      !p.stair &&
      !inCoach(p) &&
      this.lostFor >= 0.32 &&
      distance(o, p) > 4.8 &&
      this.blocked(o, p)
    )
  }
  hide(o: Person, p: Pos) {
    if (!this.canHide(o, p)) return false
    this.hiding = copy(p)
    this.left = this.duration
    this.anchor = copy(this.lastSeen ?? o)
    this.sweep = undefined
    this.sweepIn = 0
    return true
  }
  cancel() {
    this.hiding = undefined
    this.anchor = undefined
    this.sweep = undefined
    this.left = 0
    this.trace = undefined
    this.refresh = 0
  }
  observe(o: Person, p: Pos, dt: number) {
    this.foundFor = max(0, this.foundFor - dt)
    this.seen = this.canSee(o, p)
    if (this.seen) {
      if (this.lostFor > 0.7 || this.hiding) this.foundFor = 1.5
      this.lostFor = 0
      this.cancel()
      if (!p.stair) this.lastSeen = copy(p)
    } else {
      this.lostFor += dt
      this.refresh -= dt
      if (this.hiding) {
        if (p.stair || inCoach(p) || distance(this.hiding, p) > 0.075) this.cancel()
        else this.left = max(0, this.left - dt)
      }
    }
  }
  target(o: Person, p: Pos, dt: number): Pos {
    // Once concealed the real player position is never passed to pathfinding.
    // Walk to the last sighting, then check nearby unobstructed paths.
    if (this.anchor) {
      const center = this.anchor
      this.sweepIn -= dt
      if (!o.stair && distance(o, center) < 3.2 && this.sweepIn <= 0) {
        this.sweepIn = 1.06
        this.side *= -1
        const angle = o.yaw + this.side * 1.31
        this.sweep = undefined
        for (let i = 0; i < 8; i++) {
          const a = angle + i * 0.7854
          const q = { x: center.x - sin(a) * 2.25, z: center.z - cos(a) * 2.25 }
          if (distance(q, o) > 1 && this.geometry.line(center, q, 0.32)) {
            this.sweep = q
            break
          }
        }
      }
      return this.sweep ?? center
    }
    if (this.seen || p.stair || o.stair || inCoach(p)) return p
    // Without concealment the officer can still follow the trail, but takes
    // time to pick up a new bearing through occlusion.
    if (
      this.lastSeen &&
      this.lostFor < 0.85 &&
      distance(this.lastSeen, p) < 7 &&
      distance(o, this.lastSeen) > 1.45
    )
      return this.lastSeen
    if (!this.trace || this.refresh <= 0 || distance(p, this.trace) > 8) {
      this.trace = copy(p)
      this.refresh = 0.83 - 0.14 * this.level
    }
    return this.trace
  }
}
