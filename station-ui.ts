import * as T from 'three'
import './station.css'
import { bindPad } from './pad'
import {
  Station,
  cameraClear,
  defaultPitch,
  gates,
  pitch,
  along,
  pillars,
  stairs,
  shops,
  planters,
  barriers,
  dividers,
  offices,
  machines,
  platformColumns,
  seats,
  type Pos,
} from './station'
import { buildStation } from './station-view'
import { crowd } from './station-people'
const $ = (id: string) => document.getElementById(id)!
const mobile = navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches
const { cos, sin, min, max, abs, PI } = Math
type Sound = (frequency: number, seconds?: number) => void
export function initStation(tone: Sound) {
  const cover = $('station-title'),
    hud = $('concourse'),
    dialog = $('station-dialog') as HTMLDialogElement
  cover.hidden = false
  let choice: 'girl' | 'boy' = 'girl'
  for (const id of ['girl', 'boy'] as const) {
    $(id).onclick = () => {
      choice = id
      for (const item of ['girl', 'boy']) $(item).setAttribute('aria-pressed', String(item === choice))
      tone(523)
    }
  }
  $('classic').onclick = () => {
    location.hash = 'classic'
    location.reload()
  }
  const syncSound = () => $('station-waves').setAttribute('d', $('waves').getAttribute('d')!)
  syncSound()
  $('station-sound').onclick = () => {
    $('audio').click()
    syncSound()
  }
  function help() {
    $('station-heading').textContent = hud.hidden ? '操作方法' : '西宮北口駅'
    $('directions').innerHTML =
      (mobile
        ? '左スティックで移動、スワイプで視点移動。◎で正面に戻ります。パンチは右下のボタンです。'
        : 'WASD で移動。ドラッグか左右キーで視点を回転。J または左クリックでパンチ。Esc で一時停止。') +
      '<br><br>改札は近づくと自動で開きます。案内図を押すと拡大します。'
    $('station-actions').hidden = hud.hidden
    $('continue').textContent = hud.hidden ? '戻る' : '再開'
    dialog.showModal()
  }
  $('station-help').onclick = help
  $('continue').onclick = () => dialog.close()
  $('select').onclick = () => location.reload()
  $('play').onclick = () => {
    const canvas = document.createElement('canvas')
    if (!canvas.getContext('webgl2', { antialias: true })) {
      $('play').textContent = 'WebGL 2 が必要です'
      return
    }
    tone(660, 0.22)
    cover.hidden = true
    hud.hidden = false
    const scene = new T.Scene()
    const renderer = new T.WebGLRenderer({ canvas, antialias: true })
    const camera = new T.PerspectiveCamera(66, 1, 0.045, 155)
    document.body.prepend(canvas)
    let quality = 1
    function resize() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      renderer.setPixelRatio(
        min(devicePixelRatio, 1.8, Math.sqrt((mobile ? 1200000 : 2350000) / (w * h))) * quality,
      )
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    onresize = resize
    resize()
    const sim = new Station()
    sim.onSound = tone
    const station = buildStation(scene, sim)
    const pose = crowd(scene, sim, choice, station.shadow)
    const pad = bindPad($('pad')),
      keys = new Set<string>()
    const plan = $('plan') as HTMLCanvasElement
    let full = false,
      view = -1,
      moved = 0,
      px = 0,
      py = 0
    function release() {
      pad.clear()
      keys.clear()
      view = -1
    }
    function toggle() {
      release()
      full = !full
      hud.classList.toggle('full', full)
      plan.setAttribute('aria-expanded', String(full))
      plan.width = plan.height = full ? 800 : 224
      map(plan, sim, full)
    }
    plan.onclick = toggle
    plan.onkeydown = (e) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault()
        toggle()
      }
    }
    $('freeze').onclick = () => {
      release()
      help()
    }
    $('restart').onclick = () => {
      if (full) toggle()
      sim.reset()
      cameraArm = 4
      lastMap = -1
      release()
      dialog.close()
    }
    $('turn').onclick = () => {
      sim.camera = sim.player.yaw
      sim.pitch = defaultPitch
    }
    $('punch').onpointerdown = (e) => {
      e.preventDefault()
      if (!full) sim.strike()
    }
    onkeydown = (e) => {
      if (e.repeat || dialog.open) return
      if (e.code === 'KeyM' || (e.code === 'Escape' && full)) {
        e.preventDefault()
        toggle()
        return
      }
      if (full) return
      if (e.code === 'Escape') {
        e.preventDefault()
        $('freeze').click()
        return
      }
      if (e.code === 'KeyJ') sim.strike()
      keys.add(e.code)
    }
    onkeyup = (e) => keys.delete(e.code)
    onblur = release
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && !dialog.open && !full) $('freeze').click()
    })
    window.addEventListener('orientationchange', release)
    canvas.onpointerdown = (e) => {
      if (view !== -1 || full) return
      view = e.pointerId
      px = e.clientX
      py = e.clientY
      moved = 0
      canvas.setPointerCapture(view)
    }
    canvas.onpointermove = (e) => {
      if (view !== e.pointerId) return
      const dx = e.clientX - px,
        dy = e.clientY - py
      px = e.clientX
      py = e.clientY
      moved += abs(dx) + abs(dy)
      sim.camera -= dx * (e.pointerType === 'touch' ? 0.009 : 0.005)
      sim.pitch = min(0.85, max(-0.42, sim.pitch + dy * 0.005))
    }
    canvas.onpointerup =
      canvas.onlostpointercapture =
      canvas.onpointercancel =
        (e) => {
          if (e.pointerId !== view) return
          view = -1
          if (e.type === 'pointerup' && e.pointerType === 'mouse' && moved < 5) sim.strike()
        }
    let last = performance.now(),
      sample = last,
      frames = 0,
      lastMap = -1
    const press = (code: string) => Number(keys.has(code))
    let cameraArm = 4
    function frame(now: number) {
      requestAnimationFrame(frame)
      const dt = max(0, min(0.15, (now - last) / 1000))
      last = now
      if (dialog.open || full) {
        sample = now
        frames = 0
        lastMap = -1
        return
      }
      if (++frames >= 60) {
        const rate = (frames * 1000) / (now - sample)
        const next = rate < 28 ? max(0.6, quality - 0.12) : rate > 54 ? min(1, quality + 0.04) : quality
        if (next !== quality) {
          quality = next
          resize()
        }
        frames = 0
        sample = now
      }
      sim.camera += dt * 2.25 * (press('ArrowLeft') - press('ArrowRight'))
      for (let step = dt; step > 0; step -= 1 / 60)
        sim.step(
          min(1 / 60, step),
          press('KeyW') - press('KeyS') + pad.y,
          press('KeyD') - press('KeyA') + pad.x,
        )
      station.update(dt)
      // Clip the boom against pillars and walls while keeping the clock in frame.
      const p = sim.player
      const angle = sim.camera
      const reach = mobile && camera.aspect < 0.8 ? 4 : 3.6
      let arm = 0.34
      for (let d = 0.36; d <= reach; d += 0.12) {
        const x = p.x + sin(angle) * d,
          z = p.z + cos(angle) * d
        if (!cameraClear({ x, z }, 1.38 + d * Math.tan(sim.pitch))) break
        arm = d
      }
      cameraArm = Math.min(arm, T.MathUtils.damp(cameraArm, arm, 10, dt))
      arm = cameraArm
      const elevation = min(4.44, max(0.37, 1.38 + arm * Math.tan(sim.pitch)))
      camera.position.set(p.x + sin(angle) * arm, elevation, p.z + cos(angle) * arm)
      camera.lookAt(p.x, 1.5, p.z)
      if (sim.flash > 0) camera.position.y += sin(sim.time * 160) * sim.flash * 0.26
      if (sim.time - lastMap > 0.06 || sim.time < lastMap || lastMap < 0) {
        map(plan, sim, false)
        lastMap = sim.time
      }
      const place = sim.inside
        ? p.z > 19
          ? '5号線　今津方面'
          : Math.hypot(p.x, p.z) < 8
            ? 'カリヨンの鐘'
            : '2階　改札内'
        : '改札外　' + sim.lastGate
      if ($('place').textContent !== place) $('place').textContent = place
      $('news').hidden = sim.ttl <= 0
      if ($('news').textContent !== sim.message) $('news').textContent = sim.message
      $('report').hidden = sim.phase === 'calm'
      const report = {
        calm: '',
        responding: '駅員が接近中',
        reporting: '警察に通報中',
        called: '警察到着まで ' + Math.ceil(sim.timer) + ' 秒',
        pursuit: '警察官が追跡中',
        caught: '確保',
      }[sim.phase]
      if ($('report').textContent !== report) $('report').textContent = report
      pose(sim.time, arm > 0.8, camera)
      renderer.render(scene, camera)
    }
    requestAnimationFrame(frame)
  }
}
function map(canvas: HTMLCanvasElement, sim: Station, full: boolean) {
  const c = canvas.getContext('2d')!,
    n = canvas.width,
    p = sim.player
  c.fillStyle = '#0f2037'
  c.fillRect(0, 0, n, n)
  c.save()
  c.translate(n / 2, n / 2)
  if (!full) c.rotate(sim.camera)
  c.scale(n / (full ? 90 : 43), n / (full ? 90 : 43))
  c.translate(full ? 0 : -p.x, full ? -14 : -p.z)
  c.fillStyle = '#b0bbc1'
  c.fillRect(-19, -27, 40, 54)
  c.fillRect(3, 26, 12, 29)
  c.fillStyle = '#f8e8c8'
  c.fillRect(-19, -19, 36, 38)
  c.fillRect(3, 18, 12, 30)
  c.fillStyle = '#556171'
  for (const b of [...stairs, ...shops, ...planters, ...barriers, ...dividers, ...offices, ...machines])
    c.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d)
  function dot(pos: Pos, color: string, r: number) {
    c.beginPath()
    c.arc(pos.x, pos.z, r, 0, PI * 2)
    c.fillStyle = color
    c.fill()
  }
  for (const b of [...pillars, ...platformColumns]) dot(b, '#556171', 0.5)
  c.fillStyle = '#8b5943'
  for (const b of seats) c.fillRect(b.x - 1, b.z - 0.35, 2, 0.7)
  function label(
    x: number,
    y: number,
    value: string,
    size = 3.35,
    color = '#fff5d1',
    align: CanvasTextAlign = 'left',
  ) {
    c.font = 'bold ' + size + 'px sans-serif'
    c.fillStyle = color
    c.textAlign = align
    c.fillText(value, x, y)
  }
  if (full) {
    c.fillStyle = '#203855'
    for (const x of [-43, 23]) c.fillRect(x, -28, 20, 0.18)
    label(-42, -22, '駅案内', 4)
    label(-42, -18, '2F  /  HK 08', 2.55, '#a0b6cf')
    label(41, -22, '北  ↑', 3.7, '#fff5d1', 'right')
    label(41, -17, 'NORTH', 2.3, '#a0b6cf', 'right')
    label(-42, 0, '時計台', 3.55)
    label(-42, 4, 'カリヨンの鐘', 2.65, '#c8ddf0')
    label(-42, 37, '5号線', 3.55)
    label(-42, 41, '今津方面', 2.9, '#c8ddf0')
    label(41, 53, '閉じる ×', 3, '#fff5d1', 'right')
    c.strokeStyle = '#c9a55d'
    c.lineWidth = 0.28
    for (const [x1, z1, x2] of [
      [-29, -1, -1.6],
      [-29, 36, 8],
    ]) {
      c.beginPath()
      c.moveTo(x1, z1)
      c.lineTo(x2, z1)
      c.stroke()
    }
    const a = sim.staff ? '駅員' : '現在地'
    dot({ x: -40.5, z: 50 }, sim.staff ? '#ef9331' : '#235cba', 1.17)
    label(-38, 51, a, 3)
    if (sim.officer) {
      dot({ x: -40.5, z: 55 }, '#e73351', 1.17)
      label(-38, 56, '警察', 3)
    }
  }
  for (const g of gates) {
    const w = g.lanes * pitch
    c.fillStyle = '#099378'
    if (g.axis === 'z') c.fillRect(g.x - w / 2, g.z - 0.56, w, 1.12)
    else c.fillRect(g.x - 0.56, g.z - w / 2, 1.12, w)
    if (full) {
      if (g.axis === 'x') label(g.x + 6, g.z + 1, g.name)
      else if (g.z > 27) label(g.x + 9, g.z + 1, g.name)
      else {
        const a = along(g, 0, 4.75)
        label(a.x, a.z + 1, g.name, 3.15, '#0d2743', 'center')
      }
    }
  }
  dot({ x: 0, z: 0 }, '#c38a32', 1.2)
  for (const a of sim.passengers) dot(a, '#687989', 0.36)
  if (sim.staff) dot(sim.staff, '#ef9331', 0.85)
  if (sim.officer) dot(sim.officer, '#e73351', 1)
  c.translate(p.x, p.z)
  c.rotate(-sim.camera)
  c.beginPath()
  c.moveTo(0, -2.2)
  c.lineTo(1.42, 1.52)
  c.lineTo(0, 0.95)
  c.lineTo(-1.42, 1.52)
  c.closePath()
  c.fillStyle = '#235cba'
  c.fill()
  c.strokeStyle = '#fff'
  c.lineWidth = 0.28
  c.stroke()
  c.restore()
}
