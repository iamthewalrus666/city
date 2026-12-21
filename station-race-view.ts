import * as T from 'three'
import { Station, lower, worldPoint } from './station'
import { Race, courses, timeText, medal } from './station-race'
import type { Ledger } from './station-save'
import { placeName } from './station-routes'

const $ = (id: string) => document.getElementById(id)!
export function raceView(scene: T.Scene, sim: Station, race: Race, ledger: Ledger) {
  let chosen = courses[0]
  const start = $('race-count')
  const lamp = new T.MeshBasicMaterial({
    color: 0xffca60,
    transparent: true,
    opacity: 0.91,
    depthWrite: false,
    side: T.DoubleSide,
  })
  const hoop = new T.Mesh(new T.RingGeometry(1.48, 1.67, 48), lamp)
  hoop.rotation.x = -Math.PI / 2
  const insignia = new T.Mesh(new T.OctahedronGeometry(0.26), lamp)
  const stripe = new T.Mesh(
    new T.CylinderGeometry(1.66, 1.66, 0.27, 48, 1, true),
    new T.MeshBasicMaterial({
      color: 0xffd258,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  const beacon = new T.Group()
  beacon.add(hoop, insignia, stripe)
  const mint = new T.MeshBasicMaterial({
    color: 0x65fff2,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  })
  const ghost = new T.Group()
  const head = new T.Mesh(new T.IcosahedronGeometry(0.17, 1), mint)
  const torso = new T.Mesh(new T.CapsuleGeometry(0.205, 0.31, 4, 8), mint)
  const legs = [-1, 1].map((s) => {
    const knee = new T.Mesh(new T.CapsuleGeometry(0.079, 0.51, 3, 6), mint)
    knee.position.set(s * 0.095, 0.44, 0)
    return knee
  })
  head.position.y = 1.51
  torso.position.y = 1
  ghost.add(head, torso, ...legs)
  scene.add(ghost, beacon)
  function page() {
    const c = chosen,
      best = ledger.data.races[c.id]
    const coursesList = courses
      .map((o, i) => {
        const b = ledger.data.races[o.id]
        return `<button data-course="${o.id}" aria-pressed="${c === o}"><small>0${i + 1}</small><span>${o.title}</span><em>${race.course === o ? '選択中' : b ? medal(o, b.ms) + ' ' + timeText(b.ms) : '未挑戦'}</em></button>`
      })
      .join('')
    return `<section class="note-list"><div class="note-meta"><b>駅前タイムアタック</b><span>完走　${Object.keys(ledger.data.races).length} / ${courses.length}</span></div>
        <div class="note-options">${coursesList}</div></section>
      <section class="note-detail"><article>
      <div class="note-meta"><b>自己ベスト</b><strong>${best ? medal(c, best.ms) + '　' + timeText(best.ms) : '—'}</strong></div>
      <h3>${c.title}</h3><p>${c.hint}</p>
      <p class="note-perk">金 ${c.gold}秒以内　銀 ${c.silver}秒以内　銅 5分以内</p>
      <p>金色の輪を順に通過。スティックを外周まで倒すか、Shift 長押しで加速。水色の姿が自己ベストです。</p>
      <ol class="note-steps">${c.path.map((p, i) => `<li class="${race.course === c && race.index === i ? 'now' : ''}"><i>${i === 0 ? '発' : i === c.path.length - 1 ? '着' : i}</i><div><b>${placeName(p)}</b><small>${lower(p) ? '1F' : '2F'}${i && best ? '　' + timeText(best.splits[i - 1]) : ''}</small></div></li>`).join('')}</ol>
      <small class="note-help">初完走はメダルに応じて ¥400〜800。自己ベスト更新で ¥120。事件が起きると中断します。</small>
      </article><div class="note-buttons">${race.course ? '<button class="note-quiet" data-stop-race>中止</button><button class="note-cta" data-run>コースへ戻る</button>' : '<button class="note-cta" data-run>コースを選ぶ　→</button>'}</div></section>`
  }
  function draw() {
    const dest = race.checkpoint
    beacon.visible = !!dest && lower(sim.player) === lower(dest)
    if (dest && beacon.visible) {
      const wp = worldPoint(dest)
      beacon.position.set(wp.x, wp.y + 0.052, wp.z)
      insignia.position.y = 2.08 + Math.sin(sim.time * 4) * 0.13
      insignia.rotation.y = sim.time * 2.2
      stripe.position.y = 0.13
      lamp.color.setHex(race.state === 'ready' ? 0x5fffe6 : 0xffbd3c)
    }
    const a = race.ghost()
    const here = worldPoint(sim.player)
    ghost.visible = !!a && Math.hypot(a.x - here.x, a.y - here.y, a.z - here.z) > 0.65
    if (a) {
      ghost.position.set(a.x, a.y, a.z)
      ghost.rotation.y = sim.camera
      legs[0].rotation.x = Math.sin(race.time * 16) * 0.53
      legs[1].rotation.x = -legs[0].rotation.x
    }
    start.hidden = race.state !== 'count' && !(race.state === 'running' && race.time < 0.54)
    if (!start.hidden) start.textContent = race.time < 0 ? String(Math.ceil(-race.time)) : 'GO!'
    return a
  }
  return {
    page,
    draw,
    pick(id: string) {
      chosen = courses.find((c) => c.id === id) ?? chosen
    },
    get chosen() {
      return chosen
    },
  }
}
