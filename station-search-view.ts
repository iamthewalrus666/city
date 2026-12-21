import { type Station, lower, cameraClear } from './station.ts'
import { captureCost, searchSeconds, sightAngle } from './station-search.ts'
import { Ledger, amount } from './station-save.ts'
const $ = (id: string) => document.getElementById(id)!
const change = (el: Element, text: string) => {
  if (el.textContent !== text) el.textContent = text
}
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n)

export function drawSearch(c: CanvasRenderingContext2D, sim: Station, down: boolean) {
  const o = sim.officer,
    a = sim.search
  if (!o || sim.phase !== 'pursuit') return
  if (!o.stair && !o.hit && lower(o) === down) {
    // Clip the field of view on the same map geometry as the search.
    c.save()
    c.beginPath()
    c.moveTo(o.x, o.z)
    const p = { x: o.x, z: o.z }
    for (let k = -12; k <= 12; k++) {
      const angle = o.yaw + (k / 12) * sightAngle,
        dx = -Math.sin(angle),
        dz = -Math.cos(angle)
      let d = 0
      for (; d < a.range; d += 0.42) {
        p.x = o.x + dx * d
        p.z = o.z + dz * d
        if (!cameraClear(p, 1.53)) break
      }
      c.lineTo(p.x, p.z)
    }
    c.closePath()
    c.fillStyle = a.seen ? '#e8284c5e' : '#f99a3459'
    c.strokeStyle = a.seen ? '#ab143a99' : '#ce7027a9'
    c.lineWidth = 0.21
    c.fill()
    c.stroke()
    c.restore()
  }
  const v = a.lastSeen
  if (v && !a.seen && lower(v) === down) {
    c.beginPath()
    c.arc(v.x, v.z, 1.25, 0, 2 * Math.PI)
    c.lineWidth = 0.39
    c.strokeStyle = '#ba3036'
    c.stroke()
  }
}
export function searchView(sim: Station, ledger: Ledger, open: () => void) {
  const banner = $('wanted'),
    rating = $('stars'),
    message = $('search-state'),
    report = $('report')
  let charge = 0
  banner.onclick = open
  const status = () => {
    const a = sim.search
    if (sim.phase === 'caught') return '費用 −' + amount(charge)
    if (sim.phase !== 'pursuit') return '確保時 最大 ' + amount(a.fee)
    if (a.hiding) return 'そのまま待つ　' + Math.ceil(a.left) + ' 秒'
    if (sim.officer?.hit) return 'ひるんでいる'
    if (a.seen) return a.foundFor > 0 ? '再発見された' : '視認中　物陰へ'
    return sim.canHide ? '視線が切れた' : '捜索中　距離を取る'
  }
  const hud = () => {
    const a = sim.search
    banner.hidden = report.hidden = sim.phase === 'calm'
    if (banner.hidden) return
    const label = {
      calm: '',
      responding: '駅員が接近中',
      reporting: '警察に通報中',
      called: '警察到着まで ' + Math.ceil(sim.timer) + ' 秒',
      pursuit: sim.arrestTime > 0 ? '確保寸前！' : a.hiding ? '身を隠している' : '警察官が追跡中',
      caught: '確保',
    }[sim.phase]
    change(report, label)
    change(rating, stars(a.level))
    change(message, status())
    banner.classList.toggle('concealed', !!a.hiding)
    banner.classList.toggle('unseen', !a.seen && sim.phase === 'pursuit')
    $('search-left').style.transform =
      'scaleX(' +
      (a.hiding ? a.left / a.duration : sim.phase === 'caught' ? 0 : sim.stamina / 100) +
      ')'
  }
  function page() {
    const a = sim.search
    const rows = searchSeconds
      .map((sec, i) =>
        i
          ? `<li class="${i === a.level ? 'current' : ''}"><b>${stars(i)}</b><span>${sec} 秒</span><span>${amount(captureCost[i])}</span></li>`
          : '',
      )
      .join('')
    return `<section class="note-list">
      <div class="note-meta"><b>手配度と捜索</b><span>${a.level ? '手配度 ' + a.level : '平常時'}</span></div>
      <div class="note-options">
        <ul class="search-table"><li><span>手配度</span><span>隠れる時間</span><span>確保費用</span></li>${rows}</ul>
        <p class="search-status">${a.level ? status() : '事件は起きていません'}</p>
      </div></section>
    <section class="note-detail"><article>
      <div class="note-meta"><b>駅でのトラブル</b><strong>${amount(ledger.data.money)}</strong></div>
      <h3>視線を切って、物陰へ</h3>
      <p>乗客に攻撃が当たると駅員が向かい、通報を受けた警察官が追いかけます。命中するたびに手配度が上がり、追跡が厳しくなります。</p>
      <ol class="note-steps">
       <li><i>1</i><div><b>走って距離を取る</b><small>扇形は警察官の視野。赤色に変わると見られています。柱や壁、曲がり角を使いましょう。</small></div></li>
       <li><i>2</i><div><b>「隠れる」か E を押す</b><small>見失うと最後に見た場所を捜索します。階段や車内では隠れられません。</small></div></li>
       <li><i>3</i><div><b>残り時間がなくなるまで待つ</b><small>移動・攻撃・再発見で解除。視点は動かせます。</small></div></li>
      </ol><small class="note-help">確保されると所持金の範囲で費用を払い、鐘の前に戻ります。集めた品や写真、記録は残ります。</small>
     </article><div class="note-buttons"><button class="note-cta" data-resume>ゲームに戻る</button></div></section>`
  }
  function capture() {
    charge = -ledger.credit(-sim.search.fee)
    sim.announce('身柄を確保されました　−' + amount(charge) + '　時計台に戻ります', 3)
  }
  return { page, hud, capture }
}
