import { type Station, lower } from './station'
import { Market } from './station-market'
import { stop, reachable } from './station-jobs'
import { amount } from './station-save'
import { stock, supply, benefit, type Item, bagLimit } from './station-stock'
import type { Race } from './station-race'
import type { Place } from './station-routes'

const icons = {
  rest: 'M4 13Q18 4 28 9C39 13 27 22 25 16M7 20Q23 14 30 24Q36 31 27 31M4 26L16 25',
  work: 'M9 6H27V31L18 24L9 31Z M14 12H22 M14 17H20',
  photo: 'M4 12H11L14 7H22L25 12H32V30H4Z M24 21A6 6 0 1 1 12 21A6 6 0 1 1 24 21 M27 16H28',
  food: 'M4 19H32Q31 29 18 30Q5 29 4 19Z M8 31H28 M10 14C14 10 7 9 11 6 M18 14C22 10 15 8 19 4 M25 14C29 10 22 9 26 6',
}
const hex = (g: Item) => '#' + g.color.toString(16).padStart(6, '0')
function icon(g: Item) {
  return `<span aria-hidden="true" style="--dye:${hex(g)}" class="stock-icon"><svg viewBox="0 0 36 36"><path d="${icons[g.effect]}"/></svg></span>`
}
export function marketView(market: Market, sim: Station, race: Race, go: (p: Place) => void) {
  const ledger = market.ledger
  let chosen = stock[0]
  let bag = false
  let receipt = ''
  function pick(g: Item) {
    bag = false
    chosen = g
    receipt = ''
  }
  function click(d: DOMStringMap) {
    const g = chosen,
      old = sim.stamina
    receipt = ''
    if (d.item) chosen = supply(d.item) ?? chosen
    else if (d.bag !== undefined) {
      bag = !bag
      if (bag && !market.qty(chosen))
        chosen = ledger.pin ?? stock.find((x) => market.qty(x)) ?? chosen
    } else if (d.buy !== undefined) {
      if (market.buy(sim, g)) receipt = '購入しました　−' + amount(g.price)
    } else if (d.use !== undefined) {
      if (market.use(sim, g)) {
        receipt =
          g.effect === 'food'
            ? 'スタミナ回復　' + Math.round(old) + ' → ' + Math.round(sim.stamina)
            : ledger.pin
              ? 'かばんに付けました'
              : '外しました'
        if (bag && !market.qty(g)) bag = false
      }
    } else if (d.toShop !== undefined && !race.competing) {
      go(stop(g.id))
      return false
    } else return false
    return true
  }
  function page() {
    const food = chosen.effect === 'food'
    const list = bag ? stock.filter((g) => market.qty(g)) : stock
    const lines = list
      .map((g) => {
        const p = stop(g.id)
        const qty = market.qty(g)
        const status =
          g === ledger.pin
            ? '装備中'
            : qty
              ? g.effect === 'food'
                ? '×' + qty
                : '所持'
              : amount(g.price)
        return `<button data-item="${g.id}" aria-pressed="${g === chosen}">
        ${icon(g)}<span>${g.title}<small>${lower(p) ? '1F' : '2F'}　${p.name}</small></span><em>${status}</em></button>`
      })
      .join('')
    const p = stop(chosen.id),
      count = market.qty(chosen)
    const here = reachable(sim, p, 1.92),
      lock = market.lock(sim, chosen)
    const disabled = market.blocked(sim, chosen)
    const use = food
      ? sim.stamina >= 100
        ? '満タン'
        : '使う'
      : ledger.pin === chosen
        ? '外す'
        : '装備'
    const canBuy = food || !count
    const trade = here
      ? `<button class="note-cta" data-buy ${lock ? 'disabled' : ''}>${lock || amount(chosen.price) + ' で購入'}</button>`
      : `<button class="note-cta" data-to-shop ${race.competing ? 'disabled' : ''}>店へ案内　→</button>`
    const status = race.competing
      ? '競技中は効果と利用を停止します'
      : sim.phase !== 'calm'
        ? '追跡中は利用できません'
        : receipt
    receipt = ''
    return `<section class="note-list"><div class="note-meta"><b>${bag ? '持ち物' : '全20店'}　食料 ${market.load} / ${bagLimit}</b><button class="bag-switch" data-bag>${bag ? '全店を見る' : '持ち物'}</button></div>
     <div class="note-options">${lines || '<p class="stock-empty">まだ持ち物がありません。お店で食料や装備を手に入れましょう。</p>'}</div></section>
     <section class="note-detail"><article>
       <div class="note-meta"><b>${lower(p) ? '1F' : '2F'}　${p.name}</b><strong>${amount(chosen.price)}</strong></div>
       <div class="stock-title">${icon(chosen)}<div><small>${food ? '食料　所持 ' + count + ' 個' : '装備　' + (ledger.pin === chosen ? '装備中' : count ? '所持' : '未購入')}</small><h3>${chosen.title}</h3></div></div>
       <p class="stock-buff">${benefit(chosen)}</p>
       <p>${chosen.detail}</p>
       <div class="stock-readout"><span>スタミナ <strong>${Math.round(sim.stamina)} / 100</strong></span><span>装備 <strong>${ledger.pin?.title ?? 'なし'}</strong></span></div>
       <small class="note-help">購入は店頭で。食料は計5個、装備は同時に1つまで。競技中は使えません。商品・価格はゲーム用の設定です。</small>
     </article>
     <div><div class="stock-status" role="status">${status}</div>
     <div class="note-buttons">
       ${count ? `<button class="${canBuy && !bag ? 'note-quiet' : 'note-cta'}" data-use ${disabled ? 'disabled' : ''}>${use}</button>` : ''}
       ${canBuy && (!bag || !count) ? trade : ''}
     </div></div></section>`
  }
  return { click, pick, page }
}
