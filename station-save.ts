// Keep the original save key so players can continue with the same local profile.
import { bagLimit, stock, supply, type Effect } from './station-stock.ts'
import { scenes, type Subject, printReward } from './station-scenes.ts'
export const validPhoto = (s: unknown): s is string =>
  typeof s === 'string' &&
  s.length <= 280000 &&
  s.length > 70 &&
  s.startsWith('data:image/jpeg;base64,/9j/') &&
  /^[A-Za-z0-9+/]+={0,2}$/.test(s.slice(23))
export const saveKey = 'astra.nishikita.private.v5'
export type Store = Pick<Storage, 'getItem' | 'setItem'>
export const bounded = (n: unknown, max: number, fallback = 0) =>
  typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.min(max, Math.floor(n)) : fallback
export const amount = (n: number) => '¥' + n.toLocaleString('ja-JP')
export function readCounts(obj: unknown, keys: string[], max: number) {
  const result: Record<string, number> = {}
  if (obj && typeof obj === 'object')
    for (const k of keys) {
      const v = bounded((obj as Record<string, unknown>)[k], max)
      if (v) result[k] = v
    }
  return result
}
export type Best = { ms: number; splits: number[]; track: number[] }
function races(raw: unknown) {
  const valid: Record<string, Best> = {}
  if (!raw || typeof raw !== 'object') return valid
  for (const [id, size] of [
    ['arts', 2],
    ['garden', 4],
    ['under', 5],
  ] as const) {
    const v = (raw as Record<string, Best>)[id]
    if (
      !v ||
      v.ms !== bounded(v.ms, 300000) ||
      v.ms < 1000 ||
      !Array.isArray(v.splits) ||
      v.splits.length !== size ||
      v.splits.at(-1) !== v.ms ||
      !v.splits.every((x, i) => x === bounded(x, v.ms) && x > (v.splits[i - 1] || 0)) ||
      !Array.isArray(v.track) ||
      v.track.length % 3 !== 0 ||
      v.track.length > 9010 ||
      v.track.length < 6 ||
      !v.track.every((n) => Number.isInteger(n) && Math.abs(n) <= 1550)
    )
      continue
    valid[id] = { ms: v.ms, splits: v.splits, track: v.track }
  }
  return valid
}
function load(raw: string | null) {
  let saved
  try {
    saved = JSON.parse(raw || 'null')
  } catch {}
  if (saved?.version !== 1) saved = {}
  const bag: Record<string, number> = {}
  const photos: Record<string, string> = {}
  for (const s of scenes) if (validPhoto(saved.photos?.[s.id])) photos[s.id] = saved.photos[s.id]
  let left = bagLimit
  for (const g of stock) {
    const qty = bounded(saved.bag?.[g.id], g.effect === 'food' ? left : 1)
    if (!qty) continue
    bag[g.id] = qty
    if (g.effect === 'food') left -= qty
  }
  const worn = supply(saved.worn)
  const equipped = worn && worn.effect !== 'food' && bag[worn.id] ? worn.id : ''
  return {
    version: 1,
    money: bounded(saved.money, 9999999, 650),
    races: races(saved.races),
    photos,
    bag,
    worn: equipped,
    jobs: readCounts(
      saved.jobs,
      ['bookmark', 'bouquet', 'reading', 'bakery', 'taxi', 'train', 'festival'],
      9999,
    ),
  }
}
export type Progress = ReturnType<typeof load>
export class Ledger {
  readonly data: Progress
  local = false
  private store?: Store
  get pin() {
    return supply(this.data.worn)
  }
  factor(effect: Exclude<Effect, 'food'>) {
    const item = this.pin
    return item?.effect === effect ? 1 + item.power / 100 : 1
  }
  constructor(store?: Store) {
    let raw = null
    try {
      this.store = store ?? window.localStorage
      raw = this.store.getItem(saveKey)
      this.local = true
    } catch {
      this.store = undefined
    }
    this.data = load(raw)
  }
  commit() {
    if (!this.store) return
    try {
      this.store.setItem(saveKey, JSON.stringify(this.data))
      this.local = true
    } catch {
      this.local = false
    }
  }
  credit(yen: number) {
    const before = this.data.money
    this.data.money = bounded(before + Math.trunc(yen), 9999999)
    this.commit()
    return this.data.money - before
  }
  print(subject: Subject, jpeg: string) {
    if (!scenes.includes(subject) || !validPhoto(jpeg)) return
    const owned = !!this.data.photos[subject.id]
    this.data.photos[subject.id] = jpeg
    return this.credit(owned ? 0 : printReward)
  }
}
