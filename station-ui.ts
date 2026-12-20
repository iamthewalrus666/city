import * as T from 'three'
import './station.css'
import { makeGuide, drawRoute } from './station-guidance'
import type { Guide } from './station-routes'
import { FrameBudget, frameMeter } from './station-performance'
import { bindPad } from './pad'
import {
  Station,
  nearLink,
  flights,
  worldPoint,
  mapPoint,
  floorHeight,
  floorOffset,
  drop,
  progress,
  run,
  lower,
  zone,
  lowerColumns,
  links,
  lowerShops,
  platformRestroom,
  lowerBenches,
  amenities,
  destination,
  areaName,
  publicWays,
  plazas,
  plazaTrees,
  crossingFences,
  exitDivider,
  arrivalWall,
  viaduct,
  hall,
  decks,
  rect,
  type Rect,
  cameraClear,
  defaultPitch,
  gates,
  pitch,
  pillars,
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
import { actionEffects } from './station-effects'
import { crowd } from './station-people'
import { aboard, car, inCoach, inDoorway, timetable } from './station-train'
const $ = (id: string) => document.getElementById(id)!
const mobile = navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches
const { cos, sin, min, max, abs, PI } = Math
type Sound = (frequency: number, seconds?: number) => void
export function initStation(tone: Sound) {
  const budget = new FrameBudget()
  const frameTarget = $('frame-target') as HTMLSelectElement
  const meterToggle = $('show-meter') as HTMLInputElement
  const meterLabel = $('frame-meter')
  const meter = frameMeter(meterLabel)
  try {
    if (localStorage.getItem('station.fps') === '30') budget.target = 30
  } catch {}
  frameTarget.value = String(budget.target)
  frameTarget.onchange = () => {
    budget.target = frameTarget.value === '30' ? 30 : 60
    budget.reset()
    meter.reset()
    try {
      localStorage.setItem('station.fps', frameTarget.value)
    } catch {}
  }
  meterToggle.checked = new URLSearchParams(location.search).get('stats') === '1'
  meterLabel.hidden = !meterToggle.checked
  meterToggle.onchange = () => {
    meterLabel.hidden = !meterToggle.checked
    meter.reset()
  }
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
        ? '左の丸を全方向にドラッグ、または外周の矢印を押し続けて移動。画面をスワイプして視点移動。◎で正面に戻ります。右下のパンチとキックで攻撃。'
        : 'WASD で移動。ドラッグか左右キーで視点を回転。J または左クリックでパンチ、K でキック。Esc で一時停止。') +
      '<br><br>改札は近づくと自動で開きます。案内図を押すと拡大し、1Fと2Fを切り替えられます。地図の印か行き先リストを選ぶと、金色の矢印が道を示します。階段は青い印からそのまま歩いて昇り降りできます。緑は一方向のエスカレーターです。エレベーターは扉の前で' +
      (mobile ? '行先をタップ。' : 'F キー。') +
      '<br><br>2号線の乗車口では、緑のランプを合図に歩いて車内を見学できます。停車中だけの体験です。発車前に自動でホームへ戻ります。'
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
    function resize() {
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      if (!w || !h) return
      renderer.setPixelRatio(
        min(devicePixelRatio, 1.8, Math.sqrt((mobile ? 1200000 : 2350000) / (w * h))) * budget.quality,
      )
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    onresize = () => {
      release()
      resize()
      budget.reset()
      meter.reset()
    }
    resize()
    const sim = new Station()
    sim.onSound = tone
    const station = buildStation(scene, sim)
    const effects = actionEffects(scene, sim)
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
    const floorButton = $('plan-floor')
    let showGround = false
    const navigation = makeGuide(scene, sim, toggle, (down) => {
      showGround = down
      drawPlan()
    })
    function drawPlan() {
      floorButton.textContent = showGround ? '↑ 2Fを見る' : '↓ 1Fを見る'
      map(plan, sim, full, navigation.guide, showGround)
    }
    floorButton.onclick = () => {
      showGround = !showGround
      drawPlan()
    }
    function toggle() {
      release()
      full = !full
      hud.classList.toggle('full', full)
      plan.setAttribute('aria-expanded', String(full))
      plan.width = plan.height = full ? 800 : 224
      showGround = lower(mapPoint(sim.player))
      if (full) {
        navigation.guide.update(sim, true)
        navigation.preview()
      }
      drawPlan()
    }
    plan.onclick = (e) => {
      if (full) navigation.choose(plan, e, showGround)
      else toggle()
    }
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
      navigation.guide.cancel()
      sim.reset()
      cameraArm = 4
      lastMap = -1
      release()
      dialog.close()
    }
    function changeLevel() {
      if (full || dialog.open || !sim.transfer()) return
      release()
      cameraArm = 4
      lastMap = -1
    }
    $('level').onclick = changeLevel
    $('turn').onclick = () => {
      sim.camera = sim.player.yaw
      sim.pitch = defaultPitch
    }
    $('punch').onpointerdown = (e) => {
      e.preventDefault()
      if (!full) sim.strike()
    }
    $('kick').onpointerdown = (e) => {
      e.preventDefault()
      if (!full && !dialog.open) sim.startKick()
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
      if (e.code === 'KeyF') {
        changeLevel()
        return
      }
      if (e.code === 'KeyJ') sim.strike()
      if (e.code === 'KeyK') sim.startKick()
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
      showHero = true,
      lastMap = -1
    const press = (code: string) => Number(keys.has(code))
    let cameraArm = 4
    function frame(now: number) {
      requestAnimationFrame(frame)
      if (dialog.open || full || document.hidden) {
        budget.reset()
        last = now
        lastMap = -1
        return
      }
      if (!budget.shouldDraw(now)) return
      const elapsed = now - last
      last = now
      const dt = max(0, min(0.15, elapsed / 1000))
      if (budget.sample(elapsed)) resize()
      const simStart = meterLabel.hidden ? 0 : performance.now()
      const routeBefore = sim.routeMs
      sim.camera += dt * 2.25 * (press('ArrowLeft') - press('ArrowRight'))
      for (let step = dt; step > 1e-8; step -= 1 / 60)
        sim.step(
          min(1 / 60, step),
          press('KeyW') - press('KeyS') + pad.y,
          press('KeyD') - press('KeyA') + pad.x,
        )
      const simulationMs = simStart ? performance.now() - simStart : 0
      navigation.update()
      station.update(dt)
      effects()
      // Clip the boom against pillars and walls while keeping the clock in frame.
      const p = sim.player
      const center = worldPoint(p),
        angle = sim.camera + (p.stair ? 0 : 0.24 * Math.sin((Math.PI * sim.kick) / 0.65) ** 2)
      const visiting = inCoach(p)
      const reach = visiting ? 2.85 : mobile && camera.aspect < 0.8 ? 3.94 : 3.35
      // Keep the boom inside the open mouth until the camera itself has
      // crossed the threshold. A lower-floor collision box spans the whole stair.
      const stair =
        p.stair ??
        (lower(p)
          ? flights.find(
              (l) =>
                abs(p.z - l.base.z) < l.base.d / 2 - 0.18 &&
                progress(p, l) >= run &&
                progress(p, l) < run + reach,
            )
          : undefined)
      const influence = stair
        ? min(
            1,
            max(0, (progress(p, stair) + 0.3) / 1.36),
            max(0, (run + reach - progress(p, stair)) / reach),
          )
        : 0
      // Look down the flight on descent, and up towards the daylight on ascent.
      const slope = stair ? sin(angle) * stair.dir : 0
      const tilt = max(-0.34, min(0.92, sim.pitch + slope * 0.44 * influence))
      const sideView = stair ? (1 - abs(slope)) * influence : 0
      const head = 1.38 + sideView * 0.91
      const at = 1.43 - sideView * 0.42
      const height = (d: number) =>
        center.y +
        min(visiting ? 1.86 : 4.02, max(visiting ? 0.9 : 0.48, head + d * Math.tan(tilt)))
      let arm = 0.12
      for (let d = 0.15; d <= reach; d += 0.095) {
        const x = center.x + sin(angle) * d,
          z = center.z + cos(angle) * d
        const y = height(d)
        if (stair) {
          const s = progress({ x, z }, stair)
          if (s > 0 && s < run + 0.16) {
            if (y < 1.21 && abs(z - stair.top.z) > stair.top.d / 2 - 0.19) break
            if (s > stair.top.w - 0.17 && y > -0.81) break
            if (y < -drop(stair, s) + 0.27) break
          } else if (s >= run) {
            if (!cameraClear({ x, z: z - floorOffset }, y + floorHeight)) break
          } else if (!cameraClear({ x, z }, y)) break
        } else {
          const levelZ = p.z + cos(angle) * d
          if (
            !cameraClear({ x, z: levelZ }, y - center.y) &&
            !(visiting && sim.train.canPass(x, levelZ, 0.14, y - center.y))
          )
            break
        }
        arm = d
      }
      cameraArm = Math.min(arm, T.MathUtils.damp(cameraArm, arm, 6.5, dt))
      arm = cameraArm
      // Raise the viewpoint near an obstruction, then ease back out. Use a
      // small hysteresis band so the player does not flicker in narrow aisles.
      const nearWall = 1 - T.MathUtils.smoothstep(arm, 0.22, 1.48)
      const rise = stair ? 0 : nearWall * 0.23
      camera.position.set(center.x + sin(angle) * arm, height(arm) + rise, center.z + cos(angle) * arm)
      camera.lookAt(center.x, center.y + at + rise, center.z)
      if (sim.flash > 0) camera.position.y += sin(sim.time * 160) * sim.flash * 0.26
      if (sim.time - lastMap > 0.06 || sim.time < lastMap || lastMap < 0) {
        map(plan, sim, false, navigation.guide)
        lastMap = sim.time
      }
      $('kick').classList.toggle('recovering', sim.kick > 0)
      const link = nearLink(p)
      const level = $('level')
      level.hidden = !link || sim.phase === 'caught'
      if (link) {
        const text =
          (mobile ? '' : 'F　') + (lower(p) ? '↑ 2F　コンコース' : '↓ 1F　' + destination(link))
        if (level.textContent !== text) level.textContent = text
      }
      const line = zone(p)
      updateTrainInfo(sim)
      const place = visiting
        ? aboard(p)
          ? '2号線　車内見学'
          : '2号線　乗降口'
        : p.stair
          ? (p.stair.moving ? (p.stair.kind === 'up' ? '上り専用' : '下り専用') : '階段') +
            ' ' +
            p.stair.code +
            '　' +
            destination(p.stair)
          : line
            ? '1F　' + areaName(p)
            : areaName(p) ||
              (sim.inside
                ? p.z > 19
                  ? '5号線　今津方面'
                  : Math.hypot(p.x, p.z) < 8
                    ? 'カリヨンの鐘'
                    : '2階　改札内'
                : '改札外　' + sim.lastGate)
      if ($('place').textContent !== place) $('place').textContent = place
      $('news').hidden = sim.ttl <= 0
      if (sim.ttl > 0)
        $('news').classList.toggle(
          'platform-news',
          !$('train-info').hidden && sim.phase === 'calm' && !navigation.guide.target,
        )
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
      const threshold = visiting ? 0.98 : p.stair && sideView > 0.45 ? 0.62 : 1.18
      showHero = arm > threshold + (showHero ? -0.1 : 0.1)
      pose(sim.time, showHero, camera)
      renderer.render(scene, camera)
      if (!meterLabel.hidden)
        meter.record(
          now,
          elapsed,
          simulationMs,
          Math.max(0, sim.routeMs - routeBefore),
          renderer.info.render.calls,
          canvas.width,
          canvas.height,
          sim.phase === 'pursuit' ? '追跡' : p.stair ? '階段' : lower(p) ? '1F' : '2F',
        )
    }
    requestAnimationFrame(frame)
  }
}
function updateTrainInfo(sim: Station) {
  const p = sim.player,
    t = sim.train
  const info = $('train-info')
  const hidden =
    zone(p) !== 12 ||
    sim.phase === 'caught' ||
    (!inCoach(p) && (abs(p.x - car.doorX) > 13 || p.z > -89.4))
  if (hidden !== info.hidden) info.hidden = hidden
  if (hidden) return
  const visit = aboard(p)
  let state,
    advice,
    time = ''
  const toNext = Math.ceil((timetable.open - t.clock + timetable.cycle) % timetable.cycle)
  if (t.returning) {
    state = 'ホームへ移動中'
    advice = '発車前に自動で降ります'
  } else if (t.held) {
    state = 'ドアを開けて待っています'
    advice = '乗降口から離れてください'
  } else if (t.warning) {
    state = 'まもなくドアが閉まります'
    advice = visit ? '自動でホームへ戻ります' : '乗降口から離れてください'
    time = t.remaining + '秒'
  } else if (t.open) {
    state = visit ? '停車中の車内見学' : 'ドアが開いています'
    advice = visit
      ? '発車前に自動で降ります'
      : inDoorway(p)
        ? '立ち止まらずに進んでください'
        : '緑のランプの所から歩いて乗車'
    time = t.remaining + '秒'
  } else if (t.aligned && t.clock < timetable.open) {
    state = 'ドアが開きます'
    advice = '緑のランプまでお待ちください'
  } else {
    state = t.aligned
      ? 'ドアが閉まります'
      : t.clock < timetable.stop
        ? '電車が到着します'
        : '神戸三宮方面'
    advice = '次の車内見学まで'
    time = toNext + '秒'
  }
  const mode = t.warning ? 'warn' : t.open ? 'open' : 'wait'
  if (info.dataset.mode !== mode) info.dataset.mode = mode
  if ($('train-state').textContent !== state) $('train-state').textContent = state
  if ($('train-advice').textContent !== advice) $('train-advice').textContent = advice
  if ($('train-time').textContent !== time) $('train-time').textContent = time
}
const floorMaps = new Map<boolean, HTMLCanvasElement>()
function map(
  canvas: HTMLCanvasElement,
  sim: Station,
  full: boolean,
  guide: Guide,
  floor?: boolean,
) {
  const c = canvas.getContext('2d')!,
    n = canvas.width,
    p = mapPoint(sim.player),
    down = floor ?? lower(p)
  c.fillStyle = '#10233d'
  c.fillRect(0, 0, n, n)
  c.save()
  c.translate(n / 2, n / 2)
  if (!full) c.rotate(sim.camera)
  const scale = n / (full ? 118 : 43)
  c.scale(scale, scale)
  c.translate(full ? 0 : -p.x, full ? (down ? 111 : -5) : -p.z)
  function dot(a: Pos, color: string, r: number) {
    c.beginPath()
    c.arc(a.x, a.z, r, 0, PI * 2)
    c.fillStyle = color
    c.fill()
  }
  function label(
    x: number,
    z: number,
    str: string,
    size = 3,
    color = '#fff0c9',
    align: CanvasTextAlign = 'left',
  ) {
    c.font = 'bold ' + size + 'px sans-serif'
    c.textAlign = align
    c.fillStyle = color
    c.fillText(str, x, z)
  }
  if (full) floorDrawing(c, down, true)
  else {
    const startZ = down ? -163 : -49
    let base = floorMaps.get(down)
    if (!base) {
      base = document.createElement('canvas')
      base.width = base.height = 720
      const ctx = base.getContext('2d')!
      ctx.scale(6, 6)
      ctx.translate(60, -startZ)
      floorDrawing(ctx, down, false)
      floorMaps.set(down, base)
    }
    c.drawImage(base, -60, startZ, 120, 120)
  }
  if (!down) for (const a of sim.passengers) dot(a, '#6b795d', 0.42)
  if (down && sim.train.aligned) {
    c.fillStyle = '#773653'
    c.fillRect(car.x - car.halfLength, car.z - car.halfWidth, car.halfLength * 2, car.halfWidth * 2)
    c.fillStyle = sim.train.open ? '#54e3b8' : '#ffe494'
    c.fillRect(car.doorX - car.doorHalf, car.screen - 0.84, car.doorHalf * 2, 1.06)
  }
  drawRoute(c, down, full, guide)
  if (sim.staff && !down) dot(sim.staff, '#ef9331', 0.85)
  if (sim.officer && lower(mapPoint(sim.officer)) === down) dot(mapPoint(sim.officer), '#e73351', 1)
  if (full) label(52, down ? -55 : 59, '閉じる ×', 3, '#fff5d1', 'right')
  if (lower(p) !== down) {
    label(-49, down ? -145 : -38, '現在地 ' + (down ? '2F' : '1F'), 2.8, '#98d4ff')
    c.restore()
    return
  }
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

function floorDrawing(c: CanvasRenderingContext2D, down: boolean, full: boolean) {
  function blocks(objects: Rect[], color: string) {
    c.fillStyle = color
    for (const b of objects) c.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d)
  }
  function dot(a: Pos, color: string, r: number) {
    c.beginPath()
    c.arc(a.x, a.z, r, 0, PI * 2)
    c.fillStyle = color
    c.fill()
  }
  function label(
    x: number,
    z: number,
    str: string,
    size = 3,
    color = '#fff0c9',
    align: CanvasTextAlign = 'left',
  ) {
    c.font = 'bold ' + size + 'px sans-serif'
    c.textAlign = align
    c.fillStyle = color
    c.fillText(str, x, z)
  }
  if (full) {
    const z = down ? -161 : -45
    label(-42, z, '駅案内　' + (down ? '1F' : '2F'), 3.8)
    label(42, z, '北 ↑', 3.45, '#fff0c9', 'right')
  }
  if (!down) {
    blocks(hall, '#f8e8ca')
    blocks(
      [
        ...publicWays,
        rect(4.5, -26.9, 55, 3.8),
        rect(-5, 22, 24, 6),
        rect(27, 18, 18, 16),
        rect(13.95, 50.5, 10.1, 5),
      ],
      '#a5b9c2',
    )
    blocks([...dividers, ...barriers, ...offices, ...machines, ...amenities], '#56687c')
    blocks([viaduct], '#2a405c')
    for (const s of [-1, 1]) blocks([rect(viaduct.x + s * 0.8, viaduct.z, 0.25, viaduct.d)], '#95a3b8')
    blocks(shops, '#bc8055')
    blocks(planters, '#54816c')
    for (const b of [...pillars, ...platformColumns]) dot(b, '#53657b', 0.45)
    for (const b of seats) {
      c.fillStyle = '#734534'
      c.fillRect(b.x - 1, b.z - 0.35, 2, 0.7)
    }
    for (const g of gates) {
      const w = g.lanes * pitch
      c.fillStyle = '#03977a'
      if (g.axis === 'z') c.fillRect(g.x - w / 2, g.z - 0.6, w, 1.2)
      else c.fillRect(g.x - 0.6, g.z - w / 2, 1.2, w)
    }
    dot({ x: 0, z: 0 }, '#db9626', 1.5)
    if (full) {
      label(-8.25, -26, '北改札口', 2.4, '#0b2944', 'center')
      label(-12, 23.4, '南改札口', 2.25, '#0b2944', 'center')
      label(28, 18, '東改札口', 2.2, '#0b2944', 'center')
      label(34, 50, '南東改札口', 2.7)
      label(34, -30, '北東口', 2.7)
      label(35, -25, 'ACTA', 2.1, '#0b2944')
      label(-32, 29, '芸術文化センター', 1.94, '#0b2944')
      label(-43, -31, '北西口', 2.9)
      label(33, 23, '駅前', 2.35, '#0b2944')
      label(-42, 37, '時計台', 3.2)
      label(-42, 40, 'カリヨンの鐘', 2.65, '#c8ddf0')
      dot({ x: -44, z: 36 }, '#db9626', 1.2)
      label(34, 37, '5　今津方面')
      label(-42, 44, '店・売店', 2.7)
      dot({ x: -44, z: 43 }, '#bc8055', 1.2)
      label(-42, 51, '階段・エレベーター', 2.7)
      dot({ x: -44, z: 56 }, '#168464', 1.2)
      label(-42, 57, 'エスカレーター', 2.7)
      label(22, -1, '6・7　宝塚', 2.6)
      label(22, 3, '3・4　大阪梅田', 2.6)
      label(22, 7, '1・2　神戸三宮', 2.6)
      dot({ x: -44, z: 50 }, '#126799', 1.2)
    }
  } else {
    blocks(decks, '#e2ddcd')
    blocks([decks[5], plazas[0], plazas[1]], '#a5b9c2')
    blocks(crossingFences, '#394151')
    for (const tree of plazaTrees) dot(tree, '#47775f', 1.16)
    blocks([exitDivider, arrivalWall], '#384962')
    blocks(lowerShops, '#bc8055')
    blocks([platformRestroom], '#39556b')
    blocks(lowerBenches, '#386d6e')
    for (const a of lowerColumns) dot(a, '#697476', 0.47)
    if (full) {
      label(24, -139, '6・7   宝塚方面', 3.1)
      label(24, -133, '両端は降車専用', 2.45, '#bed5ec')
      label(15, -112.35, '4　降車専用', 2.4, '#0b2944', 'center')
      label(0, -108.7, '3・4   大阪梅田方面', 2.7, '#fff0c9', 'center')
      label(0, -97, '1・2   神戸三宮方面', 3, '#fff0c9', 'center')
      label(33.6, -75.5, '南東口', 2.4, '#0b2944', 'center')
      label(0, -85, '1　降車専用', 2.8, '#fff0c9', 'center')
      label(-32, -128, '北西口', 2.3, '#0b2944')
      label(-26, -66, '南西口', 2.6, '#0b2944')
      label(11.8, -62.6, '踏切', 2.5, '#0b2944', 'center')
      label(-49, -55, '青　階段・エレベーター　 緑　エスカレーター', 2.65)
    }
  }
  for (const l of links) {
    const b = down ? l.base : l.top
    const a = down ? l.exit : l.entry
    blocks([b], l.moving ? '#337460' : '#415b74')
    dot(a, l.moving ? '#168464' : '#126799', full ? 1.38 : 0.91)
    if (full) {
      if (!l.lift)
        label(
          b.x,
          b.z + 0.68,
          down
            ? l.code
            : typeof l.line === 'string'
              ? '出口'
              : l.line === 1 || l.line === 4
                ? String(l.line) + '降'
                : String(l.line).split('').join('·'),
          1.98,
          '#fff',
          'center',
        )
      label(
        a.x,
        a.z + 0.68,
        l.lift ? '↕' : l.moving && down !== (l.kind === 'up') ? '×' : down ? '↑' : '↓',
        2.1,
        '#fff',
        'center',
      )
    }
  }
}
