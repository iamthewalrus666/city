import { Race, timeText } from './station-race'
import { raceView } from './station-race-view'
import { Market } from './station-market'
import { marketView } from './station-market-view'
import { photoView } from './station-photo-view'
import { searchView } from './station-search-view'
import './station-play.css'
import * as T from 'three'
import { type Station, lower, worldPoint, dist, floorHeight, floorOffset } from './station'
import { type Guide, type Place } from './station-routes'
import { jobs, JobBoard, jobSize, bagPos } from './station-jobs'
import { Ledger, amount } from './station-save'
import { aboard } from './station-train'

const $ = (id: string) => document.getElementById(id)!
export const number = (n: number) => String(n).padStart(2, '0')
const floor = (p: Place) => (lower(p) ? '1F' : '2F')
const text = (el: Element, value: string) => {
  if (el.textContent !== value) el.textContent = value
}

// A visual target in the scene, subject to normal depth testing. The coach bag
// only exists when the real coach is aligned with its open platform door.
function jobMarkers(scene: T.Scene, sim: Station, board: JobBoard) {
  const pin = new T.Group()
  const metal = new T.MeshBasicMaterial({ color: 0xffc45b })
  const blue = new T.MeshBasicMaterial({ color: 0x306889 })
  const top = new T.Mesh(new T.OctahedronGeometry(0.22), metal)
  top.scale.y = 1.43
  pin.add(top)
  const rim = new T.Mesh(new T.TorusGeometry(0.34, 0.028, 5, 32), metal)
  pin.add(rim)
  const pouch = new T.Group()
  const bag = new T.Mesh(new T.BoxGeometry(0.39, 0.28, 0.21), blue)
  const strap = new T.Mesh(new T.TorusGeometry(0.079, 0.021, 5, 14), metal)
  strap.position.y = 0.139
  pouch.add(bag, strap)
  scene.add(pin, pouch)
  return (hide: boolean) => {
    const t = board.target,
      p = sim.player
    const show = !hide && !!t && !p.stair && lower(t.target) === lower(p) && dist(t.target, p) < 22
    pouch.visible = !!(show && t?.coach && sim.train.open)
    pin.visible =
      show && (!t?.coach || pouch.visible) && dist(p, t?.coach ? bagPos : t!.target) > 1.16
    if (!pin.visible || !t) return
    const wp = worldPoint(t.coach ? bagPos : t.target)
    if (t.coach) pouch.position.set(wp.x, wp.y + 0.875, wp.z - 0.93)
    pin.position.set(
      wp.x,
      wp.y + (t.coach ? 1.51 : 1.81) + Math.sin(sim.time * 3.1) * 0.1,
      wp.z - (t.coach ? 0.9 : 0),
    )
    pin.rotation.y = sim.camera
    top.rotation.y = sim.time * 2.4
  }
}
export function activities(scene: T.Scene, sim: Station, guide: Guide, release: () => void) {
  const ledger = new Ledger()
  const jobsBoard = new JobBoard(ledger)
  const race = new Race(ledger)
  const market = new Market(ledger, race)
  const raceScreen = raceView(scene, sim, race, ledger)
  const dash = $('dash')
  const stamina = $('stamina')
  let sprint = false
  const dashStop = () => {
    sprint = false
    dash.setAttribute('aria-pressed', 'false')
  }
  dash.onclick = () => {
    sprint = !sprint
    dash.setAttribute('aria-pressed', String(sprint))
  }
  const markers = jobMarkers(scene, sim, jobsBoard)
  const notebook = $('station-notes') as HTMLDialogElement
  const body = $('note-body')
  const tabs = $('note-sections')
  const active = $('note-active')
  const action = $('near-action')
  const money = $('note-money')
  const actionLabel = action.querySelector('span')!
  const sections = [
    ['jobs', '街の依頼'],
    ['races', 'レース'],
    ['shops', 'お店'],
    ['photos', '写真帳'],
    ['search', '手配度'],
  ]
  let section = 'jobs'
  let job = jobs[0]
  const completed = (id: string) => !!ledger.data.jobs[id]
  const route = (p: Place) => {
    guide.select(p, sim)
    sim.onSound(620, 0.09)
  }
  const close = () => {
    if (notebook.open) notebook.close()
    release()
  }
  const stores = marketView(market, sim, race, (p) => {
    close()
    route(p)
  })
  function jobPage() {
    const on = jobsBoard.job
    const current = job === on
    const status = (j: typeof job) =>
      on === j
        ? '進行中'
        : completed(j.id)
          ? '達成'
          : jobsBoard.count < j.needs
            ? j.needs + '件で解放'
            : amount(jobsBoard.price(j))
    const choices = jobs
      .map(
        (
          j,
          i,
        ) => `<button data-job="${j.id}" aria-pressed="${j === job}" class="${j.needs > jobsBoard.count ? 'locked' : ''}">
     <small>${number(i + 1)}</small><span>${j.title}</span><em>${status(j)}</em></button>`,
      )
      .join('')
    const todo = job.groups
      .map((g, i) =>
        g
          .map((t) => {
            const waiting = current && jobsBoard.remaining.includes(t)
            const done = current && (i < jobsBoard.group || (i === jobsBoard.group && !waiting))
            return `<li class="${done ? 'done' : waiting ? 'now' : ''}"><i>${done ? '✓' : floor(t.target)}</i><div><b>${t.coach ? '2号線 車内' : t.name}</b><small>${t.action}</small></div>${waiting ? `<button data-route="${t.target.id}">${jobsBoard.target === t ? '再案内' : '案内'}</button>` : ''}</li>`
          })
          .join(''),
      )
      .join('')
    const bonus = job.seconds
      ? `<p class="note-perk">受取から${job.seconds}秒以内で ＋¥150</p>`
      : ''
    const intent = current
      ? '<button class="note-quiet" data-abandon>依頼をやめる</button><button class="note-cta" data-go>続ける →</button>'
      : on
        ? '<button class="note-cta" data-ongoing>進行中の依頼を表示</button>'
        : `<button class="note-cta" data-accept ${job.needs > jobsBoard.count ? 'disabled' : ''}>${job.needs > jobsBoard.count ? job.needs + '種類の依頼を達成すると解放' : completed(job.id) ? 'もう一度受ける　→' : '依頼を受ける　→'}</button>`
    body.innerHTML = `<section class="note-list"><div class="note-meta"><b>依頼一覧</b><span>達成　${jobsBoard.count} / ${jobs.length}</span></div><div class="note-options">${choices}</div></section>
    <section class="note-detail"><article>
     <div class="note-meta"><b>${job.client}</b><strong>${completed(job.id) ? '再挑戦 ' : ''}${amount(jobsBoard.price(job))}</strong></div>
     <h3>${job.title}</h3>
     <p>${job.story}</p>
     ${job.groups.some((g) => g.length > 1) ? '<p class="note-perk">2か所の受け取り順は自由です</p>' : ''}${bonus}
     <ol class="note-steps">${todo}</ol>
     <small class="note-help">金色の印に近づき、表示ボタンか E で受け渡します。</small>
    </article><div class="note-buttons">${intent}</div></section>`
  }
  function revealSelection() {
    if (!notebook.open) return
    const selected = body.querySelector<HTMLElement>('.note-options [aria-pressed=true]')
    selected?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  new ResizeObserver(revealSelection).observe(body)
  function render() {
    const focus = document.activeElement
    const selector =
      focus instanceof HTMLButtonElement && notebook.contains(focus)
        ? focus.getAttributeNames().find((k) => k.startsWith('data-'))
        : undefined
    money.innerHTML = `<strong>${amount(ledger.data.money)}</strong><small>${ledger.local ? '端末内に保存' : 'このプレイ中のみ'}</small>`
    tabs.innerHTML = sections
      .map(
        ([id, name]) =>
          `<button data-section="${id}" aria-pressed="${section === id}">${name}</button>`,
      )
      .join('')
    body.className = 'notes-' + section
    if (section === 'jobs') jobPage()
    if (section === 'races') body.innerHTML = raceScreen.page()
    if (section === 'shops') body.innerHTML = stores.page()
    if (section === 'photos') body.innerHTML = photos.page()
    if (section === 'search') body.innerHTML = search.page()
    if (selector && focus) {
      const peers = notebook.querySelectorAll<HTMLButtonElement>('button[' + selector + ']')
      for (const el of peers)
        if (el.getAttribute(selector) === focus.getAttribute(selector) && !el.disabled)
          el.focus({ preventScroll: true })
    }
    revealSelection()
  }
  const open = (tab = section) => {
    release()
    section = tab
    if (jobsBoard.job) job = jobsBoard.job
    if (!notebook.open) notebook.showModal()
    render()
  }
  const photos = photoView(sim, ledger, race, release, close, () => open('photos'), route)
  const search = searchView(sim, ledger, () => open('search'))
  const objective = () => {
    if (jobsBoard.target && !jobsBoard.nearby(sim)) route(jobsBoard.target.target)
    else guide.cancel()
  }
  function interact() {
    if (sim.hide()) {
      release()
      updateHud()
      return true
    }
    if (race.countdown(sim)) {
      sim.ttl = 0
      if (race.checkpoint) route(race.checkpoint)
      return true
    }
    if (jobsBoard.interact(sim)) {
      objective()
      updateHud()
      return true
    }
    const store = market.nearby(sim)
    if (store) {
      stores.pick(store)
      open('shops')
      return true
    }
    return false
  }
  $('note-open').onclick = () => open()
  $('note-exit').onclick = close
  notebook.oncancel = () => release()
  active.onclick = () => open(race.course ? 'races' : 'jobs')
  action.onclick = interact
  notebook.addEventListener('click', (e) => {
    const button = (e.target as Element).closest('button')
    if (!button || !notebook.open || button.disabled) return
    const d = button.dataset
    if (d.section) section = d.section
    else if (d.resume !== undefined) {
      close()
      return
    } else if (section === 'photos') {
      if (!photos.click(d)) return
    } else if (section === 'shops') {
      if (!stores.click(d)) return
    } else if (d.course) raceScreen.pick(d.course)
    else if (d.stopRace !== undefined) {
      race.cancel()
      guide.cancel()
    } else if (d.run !== undefined) {
      close()
      if (jobsBoard.job) {
        sim.announce('依頼の完了後に参加できます')
        return
      }
      if (!race.course && !race.queue(raceScreen.chosen, sim)) {
        sim.announce('追跡が終わってから参加できます')
        return
      }
      if (!race.atStart(sim) && race.checkpoint) route(race.checkpoint)
      else guide.cancel()
      if (!race.competing)
        sim.announce(
          race.atStart(sim) ? 'スタート地点　準備ができたら開始' : 'スタート地点へ向かおう',
        )
      return
    } else if (d.job) job = jobs.find((j) => j.id === d.job)!
    else if (d.ongoing !== undefined && jobsBoard.job) job = jobsBoard.job
    else if (d.accept !== undefined) {
      if (race.course) {
        close()
        sim.announce('レース終了後に受けられます')
        return
      }
      if (!jobsBoard.accept(job, sim)) {
        close()
        sim.announce('追跡が終わってから受けられます')
        return
      }
      close()
      objective()
      sim.announce(job.title + '　受注', 1.6)
      return
    } else if (d.route || d.go !== undefined) {
      const point = jobsBoard.remaining.find((t) => t.target.id === d.route)?.target
      if (point) jobsBoard.select(point)
      close()
      objective()
      return
    } else if (d.abandon !== undefined) {
      jobsBoard.cancel()
      guide.cancel()
    } else return
    render()
  })
  function updateHud() {
    sim.pinColor = ledger.pin?.color || 0
    markers(photos.active)
    photos.hud()
    search.hud()
    const ghost = raceScreen.draw()
    guide.ghost = ghost
      ? { x: ghost.x, z: ghost.z - (ghost.y < -floorHeight * 0.5 ? floorOffset : 0) }
      : undefined
    stamina.style.transform = 'scaleX(' + sim.stamina / 100 + ')'
    stamina.classList.toggle('empty', sim.exhausted)
    dash.style.setProperty('--energy', sim.stamina * 3.6 + 'deg')
    dash.classList.toggle('tired', sim.exhausted)
    text($('note-balance'), amount(ledger.data.money))
    const j = jobsBoard.job,
      t = jobsBoard.target
    const nearby = jobsBoard.nearby(sim)
    active.hidden = !j || sim.phase !== 'calm'
    if (j && t) {
      const remaining = jobsBoard.bonusTime
      const aim = t.coach ? (aboard(sim.player) ? '通路を東へ' : '2号線の車内へ') : t.name
      text(
        active,
        `${jobsBoard.done + 1}/${jobSize(j)}　${aim}` +
          (remaining === undefined || !remaining ? '' : '　+' + Math.ceil(remaining) + '秒'),
      )
    }
    const ready = race.atStart(sim)
    if (race.course) {
      active.hidden = false
      text(
        active,
        race.state === 'ready'
          ? 'スタート　' + race.course.path[0].name
          : timeText(Math.max(0, race.time * 1000)) +
              '　' +
              race.index +
              '/' +
              (race.course.path.length - 1) +
              (race.delta ? '　' + race.delta : ''),
      )
    }
    const store = !nearby && !ready && market.nearby(sim)
    const hide = sim.canHide
    action.hidden = !nearby && !ready && !store && !hide
    text(
      actionLabel,
      hide ? '隠れる' : ready ? 'レース開始' : (nearby?.action ?? (store ? '店を見る' : '')),
    )
    $('concourse').classList.toggle('on-job', !active.hidden)
  }
  return {
    photos,
    paused: () => notebook.open,
    dashStop,
    reset: () => {
      photos.leave()
      jobsBoard.cancel()
      race.cancel()
      guide.cancel()
      dashStop()
    },
    key(e: KeyboardEvent) {
      if (photos.key(e)) return true
      if (photos.active) return false
      if (e.code === 'KeyN') {
        e.preventDefault()
        if (notebook.open) close()
        else open()
        return true
      }
      if (notebook.open) return true
      if (e.code === 'KeyC') {
        photos.enter()
        return true
      }
      if (e.code === 'KeyE') {
        interact()
        return true
      }
      return false
    },
    advance(dt: number, f: number, b: number, boost: boolean) {
      const freeze = race.state === 'count' || photos.active
      const chasing = sim.phase === 'pursuit'
      sim.step(dt, freeze ? 0 : f, freeze ? 0 : b, !freeze && (boost || sprint), market.recovery)
      if (chasing && sim.phase === 'caught') {
        search.capture()
        guide.cancel()
        release()
      }
      const old = race.checkpoint
      race.tick(sim, dt)
      if (old !== race.checkpoint) {
        if (race.checkpoint) route(race.checkpoint)
        else {
          guide.cancel()
          dashStop()
        }
      }
      jobsBoard.step(sim, dt)
    },
    hud: updateHud,
  }
}
