import * as T from 'three'
import { type Station, worldPoint, dist, lower } from './station'
import { Ledger, amount } from './station-save'
import {
  aim,
  eye,
  frame,
  frameWidth,
  frameHeight,
  invalidPoint,
  lens,
  scenes,
  printReward,
  type View,
} from './station-scenes'
import { inCoach } from './station-train'
import type { Race } from './station-race'
import type { Place } from './station-routes'
import './station-photo.css'

const $ = (id: string) => document.getElementById(id)!
const write = (el: Element, value: string) => {
  if (el.textContent !== value) el.textContent = value
}
const clamp = (v: number) => Math.min(1.18, Math.max(-1.02, v))
const lenses = [1, 1.5, 2]
function copyFrame(source: HTMLCanvasElement) {
  // Read the game canvas in the render callback before WebGL discards it.
  // The game never requests a camera stream or exports a frame to the network.
  const image = document.createElement('canvas')
  const size = Math.min(1, 720 / Math.max(source.width, source.height))
  image.width = Math.max(1, Math.round(source.width * size))
  image.height = Math.max(1, Math.round(source.height * size))
  image.getContext('2d')!.drawImage(source, 0, 0, image.width, image.height)
  const jpeg = image.toDataURL('image/jpeg', 0.84)
  return jpeg.length < 280000 ? jpeg : image.toDataURL('image/jpeg', 0.64)
}
export function photoView(
  sim: Station,
  ledger: Ledger,
  race: Race,
  release: () => void,
  close: () => void,
  open: () => void,
  go: (p: Place) => void,
) {
  const photos = ledger.data.photos
  const hud = $('concourse')
  const panel = $('lens')
  const shoot = $('lens-snap') as HTMLButtonElement
  const status = $('lens-aim'),
    title = $('lens-title')
  const zoom = $('lens-zoom')
  const trigger = $('photo-start') as HTMLButtonElement
  const viewer = $('print-view') as HTMLDialogElement
  const enlarged = $('print-image') as HTMLImageElement
  const view: View = { yaw: 0, tilt: 0, zoom: 1, aspect: 1 }
  let subject = scenes[0],
    waiting = false,
    receipt = '',
    warning = ''
  const blocked = () => !!race.course || invalidPoint(sim)
  function page() {
    const photo = photos[subject.id]
    const list = scenes
      .map(
        (s, i) =>
          `<button data-subject="${s.id}" aria-pressed="${s === subject}"><small>${photos[s.id] ? `<img alt="" src="${photos[s.id]}">` : String(i + 1).padStart(2, '0')}</small><span>${s.title}</span><em>${photos[s.id] ? '撮影済' : lower(s) ? '1F' : '2F'}</em></button>`,
      )
      .join('')
    const note = receipt
    receipt = ''
    return `<section class="note-list"><div class="note-meta"><b>街角の写真帳</b><span>撮影　${Object.keys(photos).length} / ${scenes.length}</span></div>
       <div class="note-options">${list}</div></section>
     <section class="note-detail"><article>
       <div class="note-meta"><b>${lower(subject) ? '1F' : '2F'}　${photo ? '撮影済み' : '未撮影'}</b><strong>${photo ? '保存した一枚' : '初回 ＋' + amount(printReward)}</strong></div>
       <h3>${subject.title}</h3>
       ${photo ? `<button class="saved-print" data-magnify aria-label="写真を拡大"><img src="${photo}" alt="${subject.title}"><span>拡大</span></button>` : ''}
       <p>${subject.hint}</p>
       <small class="note-help">${photo ? '撮り直すとこの一枚と入れ替わります。' : '撮影地点へ歩き、C またはカメラの絵を押します。画面を動かして枠が緑になったら E か「撮影」。'} 写真はこのゲーム内だけに保存されます。</small>
     </article><div><div class="stock-status" role="status">${note || (blocked() ? '平地での自由行動中に撮影できます' : '')}</div>
     <div class="note-buttons"><button class="note-quiet" data-photo-route ${race.competing ? 'disabled' : ''}>撮影地点へ</button>
       <button class="note-cta" data-camera ${blocked() ? 'disabled' : ''}>${photo ? '撮り直す' : 'カメラを構える'}</button></div></div></section>`
  }
  function click(d: DOMStringMap) {
    if (d.subject) subject = scenes.find((x) => x.id === d.subject) ?? subject
    else if (d.camera !== undefined && !blocked()) {
      close()
      enter(true)
      return false
    } else if (d.photoRoute !== undefined && !race.competing) {
      close()
      go(subject.point)
      return false
    } else if (d.magnify !== undefined && photos[subject.id]) {
      enlarged.src = photos[subject.id]
      enlarged.alt = subject.title
      $('print-name').textContent = subject.title
      viewer.showModal()
      return false
    } else return false
    return true
  }
  $('print-close').onclick = () => viewer.close()
  viewer.onclick = (e) => {
    if (e.target === viewer) viewer.close()
  }
  function leave() {
    release()
    hud.classList.remove('taking-photo')
    panel.hidden = true
    waiting = false
    warning = ''
  }
  function enter(requested = false) {
    if (blocked()) {
      sim.announce('レース・追跡・階段・乗車中は撮影できません')
      return
    }
    release()
    if (!requested) {
      const near = scenes.filter(
        (s) => lower(s) === lower(sim.player) && dist(s, sim.player) <= s.max,
      )
      near.sort((a, b) => dist(a.point, sim.player) - dist(b.point, sim.player))
      subject = near[0] ?? subject
    }
    view.yaw = sim.camera
    view.tilt = 0.04
    view.zoom = 1
    panel.hidden = false
    hud.classList.add('taking-photo')
    zoom.textContent = '1×'
    const factor = ledger.factor('photo')
    $('lens-frame').style.width = 100 * frameWidth * factor + 'vmin'
    $('lens-frame').style.height = 100 * frameHeight * factor + 'vmin'
    write(title, subject.title)
    write(shoot.querySelector('span')!, photos[subject.id] ? '再撮影' : '撮影')
    updateLabel()
  }
  function updateLabel() {
    const problem = frame(sim, subject, view, ledger.factor('photo'))
    shoot.disabled = !!problem
    panel.classList.toggle('ready', !problem)
    write(status, warning || problem || (photos[subject.id] ? '撮り直しできます' : '撮影できます'))
  }
  function changeZoom() {
    warning = ''
    view.zoom = lenses[(lenses.indexOf(view.zoom) + 1) % lenses.length]
    zoom.textContent = view.zoom + '×'
    updateLabel()
  }
  function center() {
    if (dist(subject, sim.player) > subject.max) return
    warning = ''
    view.yaw = aim(sim.player, subject).yaw
    view.tilt = 0.04
    updateLabel()
  }
  function releaseShutter() {
    if (!panel.hidden && !waiting) {
      warning = ''
      waiting = true
    }
  }
  trigger.onclick = () => enter()
  $('lens-leave').onclick = leave
  $('lens-center').onclick = center
  $('lens-notes').onclick = () => {
    leave()
    open()
  }
  zoom.onclick = changeZoom
  // Touch browsers may defer the synthetic click past the next rendered
  // frame after an orientation change. Queue once on a deliberate release.
  shoot.onpointerup = (e) => {
    if (e.pointerType !== 'touch' || !e.isPrimary || shoot.disabled) return
    const r = shoot.getBoundingClientRect()
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom)
      releaseShutter()
  }
  shoot.onclick = releaseShutter
  function key(e: KeyboardEvent) {
    if (viewer.open) return true
    if (panel.hidden) return false
    if (e.code.startsWith('Arrow')) {
      e.preventDefault()
      return false
    }
    if (e.code === 'KeyC' || e.code === 'Escape') {
      e.preventDefault()
      leave()
    }
    if (e.code === 'KeyN') {
      leave()
      open()
    }
    if (e.code === 'KeyZ') changeZoom()
    if (e.code === 'KeyE') releaseShutter()
    return true
  }
  function drag(dx: number, dy: number) {
    if (!dx && !dy) return
    warning = ''
    view.yaw -= dx / view.zoom
    view.tilt = clamp(view.tilt - dy / view.zoom)
  }
  function camera(cam: T.PerspectiveCamera) {
    if (!panel.hidden && blocked()) leave()
    const fov = panel.hidden ? 66 : (lens(view.zoom) * 180) / Math.PI
    if (Math.abs(cam.fov - fov) > 0.001) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
    if (panel.hidden) return
    view.aspect = cam.aspect
    const p = worldPoint(sim.player)
    cam.position.set(p.x, p.y + eye, p.z)
    cam.rotation.set(view.tilt, view.yaw, 0, 'YXZ')
    updateLabel()
  }
  function capture(canvas: HTMLCanvasElement) {
    if (!waiting || panel.hidden) return
    waiting = false
    if (frame(sim, subject, view, ledger.factor('photo')) || blocked()) return
    try {
      const payment = ledger.print(subject, copyFrame(canvas))
      if (payment === undefined) throw Error('JPEG')
      receipt =
        (payment ? '初撮影　＋' + amount(payment) : '写真を入れ替えました') +
        (ledger.local ? '' : '　保存容量が足りないため、このプレイ中のみ')
      sim.onSound(990, 0.18)
      leave()
      open()
    } catch {
      warning = '記録できませんでした。もう一度お試しください'
      updateLabel()
    }
  }
  return {
    page,
    click,
    key,
    drag,
    camera,
    capture,
    leave,
    enter,
    get active() {
      return !panel.hidden
    },
    hud: () => {
      trigger.hidden =
        !!race.course || sim.phase !== 'calm' || !!sim.player.stair || inCoach(sim.player)
    },
  }
}
