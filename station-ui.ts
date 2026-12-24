import { activities } from './station-play'
import { drawSearch } from './station-search-view'
import { Atlas } from './station-atlas'
import {
  upperTrees,
  courtSeats,
  streetProps,
  fountain,
  piano,
  books,
  flowerBeds,
  squares,
} from './district'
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
// Coarse primary pointer only: touchscreen laptops keep desktop controls.
const mobile = matchMedia('(pointer:coarse)').matches
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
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
      for (const item of ['girl', 'boy'])
        $(item).setAttribute('aria-pressed', String(item === choice))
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
        ? '左のスティックを軽く倒すと歩き、外周まで倒すと全力で走ります。スワイプで視点を回し、◎で正面に戻します。パンチとキックは右下。<br><br>駅ノートから依頼、レース、お店、写真帳、手配度へ。金色のボタンで受け渡しや隠れる操作ができます。カメラの絵で撮影。'
        : 'WASD 移動、Shift 全力、ドラッグ・左右キーで視点変更。J か左クリックでパンチ、K でキック。Esc で中断。<br><br>N で駅ノート。依頼、レース、お店、写真帳、手配度を選べます。E で受け渡しや隠れる操作、C でカメラ、Z で倍率、E で撮影。') +
      '<br><br>右上の地図で行き先を選び、金の矢印をたどります。青は階段、緑は一方通行のエスカレーター。エレベーターは' +
      (mobile ? '行先をタップ。' : 'F。地図は M。') +
      '2号線は緑のランプで乗車。発車前に自動でホームへ戻ります。'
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
        min(devicePixelRatio, 1.8, Math.sqrt((mobile ? 1200000 : 2350000) / (w * h))) *
          budget.quality,
      )
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    onresize = () => {
      // Do not release() here: a toolbar show/hide resize must not kill a
      // held key or thumb. The pad re-anchors on resize and movement-key
      // repeats re-register in onkeydown; only the camera drag is dropped.
      view = -1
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
    const pad = bindPad($('pad'), true),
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
    const atlas = new Atlas()
    const navigation = makeGuide(scene, sim, toggle, (p) => {
      atlas.reveal(p)
      controls.render()
    })
    function drawPlan() {
      floorButton.textContent = atlas.down ? '↑ 2Fを見る' : '↓ 1Fを見る'
      map(plan, sim, full, navigation.guide, atlas)
    }
    const controls = atlas.bind(plan, sim, navigation.guide, drawPlan, () => full)
    const play = activities(scene, sim, navigation.guide, release)
    floorButton.onclick = () => {
      atlas.reset(!atlas.down)
      controls.render()
    }
    function toggle() {
      release()
      full = !full
      hud.classList.toggle('full', full)
      plan.setAttribute('aria-expanded', String(full))
      plan.width = plan.height = full ? 1232 : 224
      if (full) {
        controls.start()
        navigation.guide.update(sim, true)
        navigation.preview()
        document
          .querySelector<HTMLButtonElement>('#route-places [aria-pressed=true]')
          ?.scrollIntoView({ block: 'nearest' })
      } else {
        map(plan, sim, false, navigation.guide)
      }
    }
    plan.onclick = (e) => {
      if (full) navigation.choose(plan, e, atlas)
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
      play.reset()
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
      if (!full && !dialog.open) sim.strike()
    }
    $('kick').onpointerdown = (e) => {
      e.preventDefault()
      if (!full && !dialog.open) sim.startKick()
    }
    const heldKeys = new Set([
      'KeyW', 'KeyA', 'KeyS', 'KeyD',
      'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
      'ShiftLeft', 'ShiftRight',
    ])
    onkeydown = (e) => {
      // Browser/OS chords (Ctrl+F, Cmd+M, ...) are not game input.
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.repeat) {
        // A resize/pause may have cleared `keys` while the key stayed down;
        // repeats are how a still-held movement key comes back.
        if (
          heldKeys.has(e.code) &&
          !dialog.open &&
          !full &&
          !(e.target instanceof HTMLInputElement) &&
          !(e.target instanceof HTMLSelectElement)
        )
          keys.add(e.code)
        return
      }
      if (dialog.open || e.isComposing) return
      if (!full && play.key(e)) return
      if (
        full &&
        (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) &&
        e.code !== 'Escape'
      )
        return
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
      if (document.hidden && !dialog.open && !full && !play.paused()) $('freeze').click()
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
      if (play.photos.active) {
        play.photos.drag(dx * (e.pointerType === 'touch' ? 0.006 : 0.004), dy * 0.004)
        return
      }
      sim.camera -= dx * (e.pointerType === 'touch' ? 0.009 : 0.005)
      sim.pitch = min(0.85, max(-0.42, sim.pitch + dy * 0.005))
    }
    canvas.onpointerup =
      canvas.onlostpointercapture =
      canvas.onpointercancel =
        (e) => {
          if (e.pointerId !== view) return
          view = -1
          if (
            !play.photos.active &&
            e.type === 'pointerup' &&
            e.pointerType === 'mouse' &&
            moved < 5
          )
            sim.strike()
        }
    let last = performance.now(),
      showHero = true,
      lastMap = -1
    const press = (code: string) => Number(keys.has(code))
    let cameraArm = 4,
      guardLift = 0
    function frame(now: number) {
      requestAnimationFrame(frame)
      if (dialog.open || full || play.paused() || document.hidden) {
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
      if (play.photos.active)
        play.photos.drag(
          dt * 1.34 * (press('ArrowRight') - press('ArrowLeft')),
          dt * 0.95 * (press('ArrowDown') - press('ArrowUp')),
        )
      else sim.camera += dt * 2.25 * (press('ArrowLeft') - press('ArrowRight'))
      for (let step = dt; step > 1e-8; step -= 1 / 60)
        play.advance(
          min(1 / 60, step),
          press('KeyW') - press('KeyS') + pad.y,
          press('KeyD') - press('KeyA') + pad.x,
          pad.sprint || keys.has('ShiftLeft') || keys.has('ShiftRight'),
        )
      const simulationMs = simStart ? performance.now() - simStart : 0
      navigation.update(play.photos.active)
      station.update(dt, play.photos.active)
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
      // Follow a runner beside a stairwell without framing them behind the far rail.
      // Blend the rise in while the camera crosses the lip, and out on the stairs.
      const acrossWell =
        !stair &&
        !lower(p) &&
        flights.some(({ top }) => {
          for (let d = 0.55; d < arm; d += 0.52)
            if (
              abs(center.x + sin(angle) * d - top.x) < top.w / 2 + 0.12 &&
              abs(center.z + cos(angle) * d - top.z) < top.d / 2 + 0.16
            )
              return true
          return false
        })
      guardLift = T.MathUtils.damp(guardLift, acrossWell ? 0.94 : 0, 8, dt)
      const nearWall = 1 - T.MathUtils.smoothstep(arm, 0.22, 1.48)
      const rise = stair ? 0 : nearWall * 0.23
      camera.position.set(
        center.x + sin(angle) * arm,
        height(arm) + rise + (visiting ? 0 : guardLift),
        center.z + cos(angle) * arm,
      )
      camera.lookAt(center.x, center.y + at + rise, center.z)
      if (sim.flash > 0 && !reducedMotion)
        camera.position.y += sin(sim.time * 160) * sim.flash * 0.26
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
            : areaName(p, sim.inside)
      if ($('place').textContent !== place) $('place').textContent = place
      $('news').hidden = sim.ttl <= 0
      if (sim.ttl > 0)
        $('news').classList.toggle(
          'platform-news',
          !$('train-info').hidden && sim.phase === 'calm' && !navigation.guide.target,
        )
      if ($('news').textContent !== sim.message) $('news').textContent = sim.message
      play.hud()
      const threshold = visiting ? 0.98 : p.stair && sideView > 0.45 ? 0.62 : 1.18
      showHero = arm > threshold + (showHero ? -0.1 : 0.1)
      play.photos.camera(camera)
      pose(sim.time, showHero && !play.photos.active, camera)
      renderer.render(scene, camera)
      play.photos.capture(canvas)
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
function map(canvas: HTMLCanvasElement, sim: Station, full: boolean, guide: Guide, atlas?: Atlas) {
  const c = canvas.getContext('2d')!,
    n = canvas.width,
    p = mapPoint(sim.player),
    down = atlas?.down ?? lower(p)
  c.fillStyle = '#10233d'
  c.fillRect(0, 0, n, n)
  c.save()
  c.translate(n / 2, n / 2)
  if (!full) c.rotate(sim.camera)
  const scale = n / (atlas?.size ?? 43)
  c.scale(scale, scale)
  c.translate(atlas ? -atlas.x : -p.x, atlas ? -atlas.z : -p.z)
  if (full) {
    c.beginPath()
    c.lineWidth = 0.11
    for (let i = -180; i <= 80; i += 5) {
      c.moveTo(-80, i)
      c.lineTo(80, i)
      c.moveTo(i, -180)
      c.lineTo(i, 80)
    }
    c.strokeStyle = '#bedaff13'
    c.stroke()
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
  if (full) floorDrawing(c, down, true)
  else {
    const startZ = down ? -163 : -49
    let base = floorMaps.get(down)
    if (!base) {
      base = document.createElement('canvas')
      base.width = base.height = 840
      const ctx = base.getContext('2d')!
      ctx.scale(6, 6)
      ctx.translate(70, -startZ)
      floorDrawing(ctx, down, false)
      floorMaps.set(down, base)
    }
    c.drawImage(base, -70, startZ, 140, 140)
  }
  if (!down) for (const a of sim.passengers) dot(a, '#6b795d', 0.42)
  if (down && sim.train.aligned) {
    c.fillStyle = '#773653'
    c.fillRect(car.x - car.halfLength, car.z - car.halfWidth, car.halfLength * 2, car.halfWidth * 2)
    c.fillStyle = sim.train.open ? '#54e3b8' : '#ffe494'
    c.fillRect(car.doorX - car.doorHalf, car.screen - 0.84, car.doorHalf * 2, 1.06)
  }
  drawSearch(c, sim, down)
  drawRoute(c, down, full, guide, atlas)
  if (guide.ghost && lower(guide.ghost) === down) {
    dot(guide.ghost, '#0d3c56', 1.4)
    dot(guide.ghost, '#5efbee', 1.08)
  }
  if (sim.staff && !down) dot(sim.staff, '#ef9331', 0.85)
  if (sim.officer && lower(mapPoint(sim.officer)) === down) dot(mapPoint(sim.officer), '#e73351', 1)
  if (atlas) {
    c.save()
    c.setTransform(n / 140, 0, 0, n / 140, 0, 0)
    const shade = c.createLinearGradient(0, 0, 0, 20)
    shade.addColorStop(0, '#0e2139')
    shade.addColorStop(0.7, '#0e2139ed')
    shade.addColorStop(1, '#0e213900')
    c.fillStyle = shade
    c.fillRect(0, 0, 140, 20)
    label(6, 11, '駅と街　' + (down ? '1F' : '2F'), 4.65)
    label(134, 11, '北 ↑', 4.45, '#fff0c9', 'right')
    c.fillStyle = '#0d223ddb'
    c.beginPath()
    c.roundRect(5, 124.6, 49, 11, 3)
    c.fill()
    const desc =
      lower(p) !== down
        ? '現在地　' + (down ? '2F' : '1F')
        : atlas.zoom > 1
          ? '拡大　' + Math.round(atlas.zoom * 100) + '%'
          : '構内と駅前'
    label(8, 132, desc, 3.7, '#dbeeff')
    c.restore()
  }
  if (lower(p) !== down) {
    c.restore()
    return
  }
  c.translate(p.x, p.z)
  c.rotate(-sim.camera)
  if (atlas) c.scale(1 / Math.sqrt(atlas.zoom), 1 / Math.sqrt(atlas.zoom))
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
    for (const s of [-1, 1])
      blocks([rect(viaduct.x + s * 0.8, viaduct.z, 0.25, viaduct.d)], '#95a3b8')
    blocks(shops, '#bc8055')
    blocks(squares, '#c5d8da')
    blocks([...planters, ...upperTrees, ...flowerBeds], '#4c8268')
    blocks(courtSeats, '#986d51')
    blocks([fountain], '#248e9d')
    blocks([books, piano], '#603949')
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
      label(-9.8, -26, '北改札口', 2.4, '#0b2944', 'center')
      label(-12, 23.4, '南改札口', 2.25, '#0b2944', 'center')
      label(28, 18, '東改札口', 2.2, '#0b2944', 'center')
      label(34, 50, '南東改札', 2.85)
      label(34, -31, '北東口', 3)
      label(56.5, -40, 'アクタ西宮', 3.14, '#ffe6a6', 'center')
      label(-52, 15, '芸術文化センター', 3.15, '#ffe6a6', 'center')
      label(56, 9, 'ガーデンズ', 3.12, '#ffe6a6', 'center')
      label(-43, -31, '北西口', 3)
      label(-48, -7, '改札内', 3.25)
      label(-48, -1, '改札外', 3.25, '#bcdbe7')
      blocks([rect(-52, -8, 3.3, 3.3)], '#f8e8ca')
      blocks([rect(-52, -2, 3.3, 3.3)], '#a5b9c2')
      label(-29, 22, '南西口', 3)
      label(-50, 46.7, 'お店・売店', 3)
      label(-50, 52, '階段・エレベーター', 3)
      label(-50, 57.3, 'エスカレーター', 3)
      dot({ x: -54, z: 45.6 }, '#bc8055', 1.55)
      dot({ x: -54, z: 50.9 }, '#2e96c9', 1.55)
      dot({ x: -54, z: 56.2 }, '#28ae8b', 1.55)
      label(35, 38, '5　今津', 3.15)
      label(22, -1, '6・7　宝塚', 2.65)
      label(22, 3, '3・4　大阪梅田', 2.65)
      label(22, 7, '1・2　神戸三宮', 2.65)
    }
  } else {
    blocks(decks, '#e2ddcd')
    blocks([decks[5], plazas[0], plazas[1]], '#a5b9c2')
    blocks(crossingFences, '#394151')
    for (const tree of plazaTrees) dot(tree, '#47775f', 1.16)
    blocks([exitDivider, arrivalWall], '#384962')
    blocks(lowerShops, '#bc8055')
    blocks([platformRestroom], '#39556b')
    blocks([...lowerBenches, ...streetProps], '#386d6e')
    for (const a of lowerColumns) dot(a, '#697476', 0.47)
    if (full) {
      label(24, -139, '6・7   宝塚方面', 3.1)
      label(24, -133, '両端は降車専用', 2.45, '#bed5ec')
      label(15, -112.35, '4　降車専用', 2.4, '#0b2944', 'center')
      label(-17, -108.7, '3・4   大阪梅田方面', 2.7, '#fff0c9', 'center')
      label(-17, -96.6, '1・2   神戸三宮方面', 3, '#fff0c9', 'center')
      label(33.6, -75.5, '南東口', 2.4, '#0b2944', 'center')
      label(-17, -85, '1　降車専用', 2.8, '#fff0c9', 'center')
      label(-43, -139, '北西口　甲風園', 3.1)
      label(-32, -68.7, '南西口', 2.5, '#0b2944')
      label(11.8, -62.6, '踏切', 2.5, '#0b2944', 'center')
      label(-51, -147, '青　階段・エレベーター', 2.65)
      label(-51, -143, '緑　エスカレーター', 2.65)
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
