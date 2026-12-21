import { dist, type Station } from './station.ts'
import { reachable, stop } from './station-jobs.ts'
import { Ledger, amount } from './station-save.ts'
import { stock, bagLimit, type Item } from './station-stock.ts'
import type { Race } from './station-race.ts'

const stalls = stock.map((item) => ({ item, place: stop(item.id) }))
export class Market {
  readonly ledger: Ledger
  private race: Race
  constructor(ledger: Ledger, race: Race) {
    this.ledger = ledger
    this.race = race
  }
  get load() {
    return stock.reduce((sum, g) => sum + (g.effect === 'food' ? this.qty(g) : 0), 0)
  }
  qty(g: Item) {
    return this.ledger.data.bag[g.id] || 0
  }
  nearby(sim: Station) {
    if (this.race.competing || sim.phase !== 'calm' || sim.player.stair) return
    let r = 1.92,
      best: Item | undefined
    for (const { place, item } of stalls) {
      const d = dist(sim.player, place)
      if (d <= r && reachable(sim, place, r)) {
        r = d
        best = item
      }
    }
    return best
  }
  lock(sim: Station, g: Item) {
    if (!stock.includes(g)) return '取扱いなし'
    if (this.race.competing) return '競技中は利用できません'
    if (sim.phase !== 'calm') return '追跡が終わるまでお待ちください'
    if (!reachable(sim, stop(g.id), 1.92)) return '店先に近づいてください'
    if (g.effect === 'food' ? this.load >= bagLimit : this.qty(g) > 0)
      return g.effect === 'food' ? '食べ物がいっぱいです' : '購入済み'
    if (this.ledger.data.money < g.price)
      return amount(g.price - this.ledger.data.money) + ' 足りません'
    return ''
  }
  buy(sim: Station, g: Item) {
    if (this.lock(sim, g)) return false
    this.ledger.data.bag[g.id] = this.qty(g) + 1
    this.ledger.credit(-g.price)
    sim.onSound(860, 0.16)
    return true
  }
  blocked(sim: Station, g: Item) {
    return (
      !stock.includes(g) ||
      !this.qty(g) ||
      this.race.competing ||
      sim.phase !== 'calm' ||
      (g.effect === 'food' && sim.stamina >= 100)
    )
  }
  use(sim: Station, g: Item) {
    if (this.blocked(sim, g)) return false
    const data = this.ledger.data
    if (g.effect === 'food') {
      sim.recover(g.power)
      if (!--data.bag[g.id]) delete data.bag[g.id]
    } else data.worn = data.worn === g.id ? '' : g.id
    this.ledger.commit()
    sim.pinColor = this.ledger.pin?.color || 0
    sim.onSound(1050, 0.15)
    return true
  }
  get recovery() {
    return this.race.competing ? 1 : this.ledger.factor('rest')
  }
}
