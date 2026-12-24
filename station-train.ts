import type { Pos } from './station.ts'

// One walk-through coach on track 2. All distances are in the 1F navigation
// space. Share these dimensions between movement, screen doors and the train.
export const car = {
  index: 2, // third car, counting from the west
  x: 6.55,
  z: -96.02,
  halfLength: 6.465,
  halfWidth: 1.55,
  doorX: 6.55 - 4 * 1.118,
  doorHalf: 0.85,
  screen: -94.05,
  screenDepth: 0.26,
  aisle: 0.91,
}
export const landing2 = { x: car.doorX, z: car.screen + 0.93 }
// The whole platform fence is solid in the static grid. The player gets a
// temporary exception only for the aligned opening, never for adjacent panels.
export const gate2 = { x: 0, z: car.screen, w: 80, d: car.screenDepth }
const { abs, min, max } = Math
const trainWall = car.z + car.halfWidth
const platformLimit = car.screen + car.screenDepth / 2 + 0.29
export const inDoorway = (p: Pos) =>
  abs(p.x - car.doorX) < car.doorHalf + 0.29 && p.z < platformLimit && p.z > trainWall - 0.4
export const aboard = (p: Pos) =>
  abs(p.x - car.x) < car.halfLength && p.z <= trainWall - 0.4 && p.z >= car.z - car.halfWidth
export const inCoach = (p: Pos) => inDoorway(p) || aboard(p)

export const timetable = {
  stop: 12,
  unlock: 12.42,
  open: 13.5,
  warn: 22,
  close: 26,
  lock: 27.1,
  depart: 28,
  cycle: 46,
}
export function serviceOffset(t: number) {
  if (t < timetable.stop) return 84 * ((timetable.stop - t) / 12) ** 2
  if (t <= timetable.depart) return 0
  return -84 * ((t - timetable.depart) / 12) ** 2
}
function ease(t: number) {
  const x = max(0, min(1, t))
  return x * x * (3 - 2 * x)
}

// Standing in the doorway freezes departure, but not forever: after a
// generous continuous hold the player is guided back to the platform
// exactly like a passenger who stayed aboard. The limit sits above the
// ~47 s hold the timetable tests exercise on purpose.
export const doorwayHoldLimit = 60

export class TrainStop {
  clock = 11
  held = false
  returning = false
  private heldFor = 0
  get offset() {
    return serviceOffset(this.clock)
  }
  get aligned() {
    return this.clock >= timetable.stop && this.clock < timetable.depart && this.offset === 0
  }
  get doors() {
    if (!this.aligned) return 0
    const t = this.clock
    return min(ease((t - timetable.unlock) / 0.91), 1 - ease((t - timetable.close - 0.13) / 0.96))
  }
  get screen() {
    if (!this.aligned) return 0
    const t = this.clock
    return min(ease((t - timetable.unlock - 0.14) / 0.93), 1 - ease((t - timetable.close) / 0.92))
  }
  get open() {
    return (
      this.aligned &&
      this.clock >= timetable.open &&
      this.clock <= timetable.close &&
      this.doors === 1 &&
      this.screen === 1
    )
  }
  get warning() {
    return this.open && this.clock >= timetable.warn
  }
  get remaining() {
    return Math.max(0, Math.ceil(timetable.close - this.clock))
  }

  // This is an overlay on the platform boundary, never a route over the tracks.
  // Keep both end walls, both banks of seats and the far doors solid.
  canPass(x: number, z: number, r = 0.29, height = 0) {
    if (z > platformLimit || z < car.z - car.halfWidth || !this.open) return false
    // The camera can look over the seats. Walking straight in stops in the
    // aisle, where the player can immediately turn and walk along the car.
    const width = height > 1.28 ? car.halfWidth - 0.13 : car.aisle
    if (abs(x - car.doorX) <= car.doorHalf - r && z >= car.z - width + r) return true
    return abs(x - car.x) <= car.halfLength - 0.14 - r && abs(z - car.z) <= width - r
  }

  // Freeze the entire service before either door starts closing. A player
  // standing on the threshold decides which side to clear it on.
  advance(dt: number, p: Pos) {
    const prev = this.clock
    const next = prev + dt
    this.held = false
    if (prev <= timetable.close && next >= timetable.close) {
      if (this.returning) {
        this.heldFor = 0
        if (p.z < landing2.z - 0.001) return
        this.returning = false
        this.clock = next
        return 'returned'
      }
      if (inDoorway(p)) {
        this.heldFor += dt
        if (this.heldFor >= doorwayHoldLimit) {
          this.heldFor = 0
          this.held = false
          this.clock = timetable.close
          this.returning = true
          return 'return'
        }
        this.held = true
        this.clock = timetable.close
        return
      }
      this.heldFor = 0
      if (aboard(p)) {
        this.clock = timetable.close
        this.returning = true
        return 'return'
      }
    } else this.heldFor = 0
    this.clock = next % timetable.cycle
    if (prev < timetable.open && next >= timetable.open) return 'opened'
    if (prev < timetable.warn && next >= timetable.warn) return 'warning'
  }

  // At the end of a visit walk down the aisle, then out through the same
  // opening. Move at a bounded speed, without switching floors or teleporting.
  guideOut(p: Pos, dt: number) {
    const dx = car.doorX - p.x
    const speed = 3.45
    const rate = (d: number) => Math.sign(d) * min(speed, abs(d) / max(dt, 1e-6))
    if (abs(dx) <= 0.001) return { x: 0, z: rate(landing2.z - p.z) }
    if (abs(dx) > car.doorHalf - 0.29 && abs(car.z - p.z) > 0.001)
      return { x: 0, z: rate(car.z - p.z) }
    return { x: rate(dx), z: 0 }
  }
}
