import { type Station, worldPoint, lower, dist } from './station.ts'
import { stop, reachable } from './station-jobs.ts'
import { Ledger, amount } from './station-save.ts'
import { type Place } from './station-routes.ts'
export type Course = {
  id: string
  title: string
  hint: string
  path: Place[]
  gold: number
  silver: number
}
export const courses: Course[] = [
  {
    id: 'arts',
    title: '花道スプリント',
    hint: '南改札を出て右へ。屋根の下をまっすぐピアノまで。',
    path: ['clock', 'south', 'arts'].map(stop),
    gold: 13,
    silver: 22,
  },
  {
    id: 'garden',
    title: '噴水と空中回廊',
    hint: '東改札から庭を回って南東改札へ。一周して東改札に戻ろう。',
    path: ['east', 'gardens', 'walk', 'se', 'east'].map(stop),
    gold: 31,
    silver: 47,
  },
  {
    id: 'under',
    title: '南踏切リレー',
    hint: '南改札を抜けて1階の南西口へ。踏切を横断して南東口から駅に戻ろう。',
    path: ['clock', 'south', 'sw', 'crossing', 'foyer', 'east'].map(stop),
    gold: 26,
    silver: 44,
  },
]
export const timeText = (ms: number) => (ms / 1000).toFixed(2) + ' 秒'
export const medal = (c: Course, ms: number) =>
  ms <= c.gold * 1000 ? '金' : ms <= c.silver * 1000 ? '銀' : '銅'

export class Race {
  course?: Course
  state: 'off' | 'ready' | 'count' | 'running' = 'off'
  private ledger: Ledger
  private splits: number[] = []
  private track: number[] = []
  time = 0
  index = 0
  splitNotice = ''
  private until = 0
  private staminaBefore?: { sim: Station; stamina: number; exhausted: boolean }
  constructor(ledger: Ledger) {
    this.ledger = ledger
  }
  get best() {
    return this.course ? this.ledger.data.races[this.course.id] : undefined
  }
  get checkpoint() {
    return this.course?.path[this.index]
  }
  get delta() {
    return this.until > this.time ? this.splitNotice : ''
  }
  get competing() {
    return this.state === 'running' || this.state === 'count'
  }
  queue(c: Course, sim: Station) {
    if (this.course || sim.phase !== 'calm' || !courses.includes(c)) return false
    this.course = c
    this.state = 'ready'
    this.index = 0
    return true
  }
  atStart(sim: Station) {
    return this.state === 'ready' && !!this.checkpoint && reachable(sim, this.checkpoint, 1.48)
  }
  countdown(sim: Station) {
    if (!this.atStart(sim) || sim.phase !== 'calm' || sim.kick > 0 || sim.punch > 0) return false
    this.time = -3
    this.state = 'count'
    this.index = 1
    // Snapshot stamina so cancelling cannot be used as a free refill.
    this.staminaBefore = { sim, stamina: sim.stamina, exhausted: sim.exhausted }
    sim.recover(100)
    sim.onSound(470, 0.1)
    return true
  }
  cancel(finished = false) {
    if (!finished && this.staminaBefore) {
      const { sim, stamina, exhausted } = this.staminaBefore
      sim.stamina = stamina
      sim.exhausted = exhausted
    }
    this.staminaBefore = undefined
    this.course = undefined
    this.index = this.time = this.until = 0
    this.track = []
    this.splits = []
    this.state = 'off'
    this.splitNotice = ''
  }
  // 10 Hz, fixed 10 cm units, no giant image or video saved.
  private sample(sim: Station) {
    const p = worldPoint(sim.player)
    this.track.push(Math.round(p.x * 10), Math.round(p.y * 10), Math.round(p.z * 10))
  }
  ghost() {
    const best = this.best
    if (!best || this.state !== 'running' || this.time * 1000 > best.ms) return
    const path = best.track,
      i = Math.floor(this.time * 10) * 3
    if (i + 5 >= path.length) return
    // A lift changes levels in one simulation step. Never draw a straight
    // path through the shaft or a return transfer.
    if (
      Math.abs(path[i + 4] - path[i + 1]) > 10 ||
      Math.abs(path[i + 3] - path[i]) > 17 ||
      Math.abs(path[i + 5] - path[i + 2]) > 17
    )
      return
    const f = this.time * 10 - i / 3
    const interp = (j: number) => (path[i + j] + (path[i + j + 3] - path[i + j]) * f) * 0.1
    return { x: interp(0), y: interp(1), z: interp(2) }
  }
  tick(sim: Station, dt: number) {
    const c = this.course
    if (!c) return
    if (sim.phase !== 'calm') {
      this.cancel()
      return
    }
    if (this.state === 'ready') return
    const previous = this.time
    this.time += dt
    if (this.state === 'count') {
      if (this.time < -1e-8) {
        if (Math.ceil(-previous) !== Math.ceil(-this.time)) sim.onSound(470, 0.1)
        return
      }
      this.state = 'running'
      this.time = 0
      this.sample(sim)
      sim.onSound(960, 0.26)
      return
    }
    if (this.time > 300) {
      sim.announce('コース終了　制限時間の5分を過ぎました')
      this.cancel()
      return
    }
    if (this.time * 10 + 1e-8 >= this.track.length / 3) this.sample(sim)
    const p = sim.player,
      target = this.checkpoint
    if (
      !target ||
      lower(p) !== lower(target) ||
      dist(target, p) > 1.78 ||
      !reachable(sim, target, 1.78)
    )
      return
    const ms = Math.round(this.time * 1000),
      best = this.best
    this.splits.push(ms)
    const baseline = best?.splits[this.index - 1]
    if (baseline !== undefined) {
      this.splitNotice = (ms <= baseline ? '−' : '+') + timeText(Math.abs(ms - baseline))
      this.until = this.time + 3.5
    }
    this.index++
    sim.onSound(620 + this.index * 70, 0.11)
    if (this.index < c.path.length) return
    const record = !best || ms < best.ms
    let receipt = ''
    if (record) {
      this.ledger.data.races[c.id] = { ms, splits: this.splits, track: this.track }
      // Update reward scales with the improvement (¥20 per second, capped
      // at ¥120) so inching a slow record down cannot out-earn a gold run.
      const pay = best
        ? Math.min(120, Math.floor((best.ms - ms) / 50))
        : ms <= c.gold * 1000
          ? 800
          : ms <= c.silver * 1000
            ? 600
            : 400
      receipt =
        '　' + (best ? '自己ベスト更新' : '初完走') + ' ＋' + amount(this.ledger.credit(pay))
    } else receipt = '　ベスト ' + timeText(best.ms)
    this.cancel(true)
    sim.announce('完走　' + medal(c, ms) + '　' + timeText(ms) + receipt, 5.5)
    sim.onSound(1160, 0.36)
  }
}
