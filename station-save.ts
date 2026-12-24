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
// Photos live under their own key (real localStorage only) so a quota failure
// on bulky photo data cannot take money/jobs/records down with it. Corrupt or
// future-version saves are copied to the backup key before being reset.
export const photoKey = saveKey + '.photos'
export const backupKey = saveKey + '.backup'
const probeKey = saveKey + '.probe'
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
function parseSaved(raw: string | null) {
  try {
    const saved = JSON.parse(raw || 'null')
    return saved?.version === 1 ? saved : undefined
  } catch {
    return undefined
  }
}
function load(raw: string | null, photosRaw?: string | null) {
  const saved = parseSaved(raw) ?? {}
  const bag: Record<string, number> = {}
  const photos: Record<string, string> = {}
  // Split photo storage wins; fall back to photos embedded in old saves.
  let photoSource = saved.photos
  if (photosRaw != null) {
    try {
      photoSource = JSON.parse(photosRaw)
    } catch {
      photoSource = undefined
    }
  }
  for (const s of scenes) if (validPhoto(photoSource?.[s.id])) photos[s.id] = photoSource[s.id]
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
const clone = (data: Progress): Progress => JSON.parse(JSON.stringify(data))
export class Ledger {
  readonly data: Progress
  local = false
  private store?: Store
  // True only for the real window.localStorage path. Injected stores (tests)
  // keep the legacy single-key behaviour exactly.
  private real = false
  private lastRaw: string | null = null
  private lastPhotosRaw: string | null = null
  private base: Progress
  get pin() {
    return supply(this.data.worn)
  }
  factor(effect: Exclude<Effect, 'food'>) {
    const item = this.pin
    return item?.effect === effect ? 1 + item.power / 100 : 1
  }
  constructor(store?: Store) {
    let raw: string | null = null
    let photosRaw: string | null = null
    try {
      this.real = !store
      this.store = store ?? window.localStorage
      raw = this.store.getItem(saveKey)
      if (this.real) photosRaw = this.store.getItem(photoKey)
      this.local = true
    } catch {
      this.store = undefined
      this.real = false
    }
    if (this.real && this.store && raw && !parseSaved(raw)) {
      // Corrupt or future-version save: preserve the original before reset.
      try {
        if (!this.store.getItem(backupKey)) this.store.setItem(backupKey, raw)
      } catch {}
    }
    this.data = load(raw, this.real ? photosRaw : undefined)
    this.base = clone(this.data)
    this.lastRaw = raw
    this.lastPhotosRaw = photosRaw
    if (this.real && this.store) {
      // Probe writability up front so `local` is not a false promise.
      try {
        this.store.setItem(probeKey, '1')
        ;(this.store as Storage).removeItem?.(probeKey)
      } catch {
        this.local = false
      }
      try {
        window.addEventListener('storage', (e) => {
          if (e.key === saveKey || e.key === photoKey) this.syncFromStorage()
        })
      } catch {}
    }
  }
  // Re-read storage (another tab wrote) and fold it into `data` in place,
  // keeping the object reference stable for existing holders.
  syncFromStorage() {
    if (!this.store) return
    let raw: string | null
    let photosRaw: string | null = null
    try {
      raw = this.store.getItem(saveKey)
      if (this.real) photosRaw = this.store.getItem(photoKey)
    } catch {
      return
    }
    if (raw === this.lastRaw && photosRaw === this.lastPhotosRaw) return
    const external = load(raw, this.real ? photosRaw : undefined)
    Object.assign(this.data, this.merge(external))
    this.base = clone(this.data)
    this.lastRaw = raw
    this.lastPhotosRaw = photosRaw
  }
  // Merge an external tab's state with unsaved local changes (diff vs base):
  // money/bag/jobs move by local delta, records/photos/worn take whichever
  // side changed. Result is re-sanitised through load() for caps/validity.
  private merge(external: Progress): Progress {
    const local = this.data
    const base = this.base
    const counts = (a: Record<string, number>, b: Record<string, number>, c: Record<string, number>) => {
      const out: Record<string, number> = {}
      for (const k of new Set([...Object.keys(a), ...Object.keys(b), ...Object.keys(c)])) {
        const v = (c[k] ?? 0) + ((a[k] ?? 0) - (b[k] ?? 0))
        if (v > 0) out[k] = v
      }
      return out
    }
    const pick = <T,>(a: Record<string, T>, b: Record<string, T>, c: Record<string, T>) => {
      const out: Record<string, T> = { ...c }
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
        if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) {
          if (a[k] === undefined) delete out[k]
          else out[k] = a[k]
        }
      }
      return out
    }
    return load(
      JSON.stringify({
        version: 1,
        money: Math.max(0, external.money + (local.money - base.money)),
        races: pick(local.races, base.races, external.races),
        photos: pick(local.photos, base.photos, external.photos),
        bag: counts(local.bag, base.bag, external.bag),
        worn: local.worn !== base.worn ? local.worn : external.worn,
        jobs: counts(local.jobs, base.jobs, external.jobs),
      }),
    )
  }
  commit() {
    if (!this.store) return
    // If another tab wrote since our last sync, merge instead of clobbering.
    try {
      const raw = this.store.getItem(saveKey)
      const photosRaw = this.real ? this.store.getItem(photoKey) : null
      if (raw !== this.lastRaw || photosRaw !== this.lastPhotosRaw) {
        const external = load(raw, this.real ? photosRaw : undefined)
        Object.assign(this.data, this.merge(external))
        // Rebase so a failed write + retry does not apply the delta twice.
        this.base = clone(external)
      }
    } catch {}
    try {
      if (this.real) {
        // Progress first, photos second: a photo quota failure must not
        // lose money/jobs/records.
        const { photos, ...progress } = this.data
        const raw = JSON.stringify(progress)
        this.store.setItem(saveKey, raw)
        this.lastRaw = raw
        this.local = true
        try {
          const photosRaw = JSON.stringify(photos)
          this.store.setItem(photoKey, photosRaw)
          this.lastPhotosRaw = photosRaw
        } catch {
          this.local = false
        }
      } else {
        const raw = JSON.stringify(this.data)
        this.store.setItem(saveKey, raw)
        this.lastRaw = raw
        this.local = true
      }
      this.base = clone(this.data)
    } catch {
      this.local = false
    }
  }
  credit(yen: number) {
    if (!Number.isFinite(yen)) return 0
    const before = this.data.money
    const after = Math.max(0, Math.min(9999999, before + Math.trunc(yen)))
    this.data.money = after
    this.commit()
    return after - before
  }
  print(subject: Subject, jpeg: string) {
    if (!scenes.includes(subject) || !validPhoto(jpeg)) return
    const owned = !!this.data.photos[subject.id]
    this.data.photos[subject.id] = jpeg
    return this.credit(owned ? 0 : printReward)
  }
}
