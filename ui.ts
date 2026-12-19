import {
  Game,
  saveProfile,
  colors,
  models,
  recordText,
  jobs,
  distance,
  route,
  raceStart,
  type Mode,
  type Point,
} from './game'
const $ = (id: string) => document.getElementById(id)!
const tips: Record<Mode, string> = {
  free: '広場に戻る。青い愛車で自由に街を走ろう。',
  delivery: '赤い車を奪い、手配を消して港の金の輪へ。350 G',
  fight: '広場で3人を倒そう。回避と風魔法も使える。250 G',
  escape: '最大手配でスタート。10秒間視界から消えよう。500 G',
  race: '海沿いのゲート10個を順番に通過しよう。400 G',
  drift: '60秒間、円内をドリフト。100 ptで250 G',
}
const clamp = (a: number) => Math.max(-1, Math.min(1, a))
function html(id: string, s: string) {
  const el = $(id)
  if (el.dataset.last !== s) {
    el.innerHTML = s
    el.dataset.last = s
  }
}
export function interfaceFor(
  g: Game,
  screen: HTMLCanvasElement,
  mobile: boolean,
  tone: (n: number) => void,
  updateSound: () => void,
) {
  const menu = $('menu') as HTMLDialogElement,
    guide = $('guide') as HTMLDialogElement
  const paused = () => menu.open || guide.open
  const profile = g.profile,
    keys = new Set<string>(),
    held = new Map<string, number>()
  const stick = $('stick'),
    knob = stick.querySelector('i')!,
    panel = $('panel')
  let pitch = 0.27,
    stickId = -1,
    originX = 0,
    originY = 0,
    stickRadius = 0,
    viewId = -1,
    axisX = 0,
    axisY = 0,
    lastX = 0,
    lastY = 0,
    drag = 0,
    charge = 0
  let saved = true
  g.onSave = () => {
    saved = saveProfile(profile)
  }
  function clearStick() {
    stickId = -1
    axisX = axisY = 0
    knob.style.transform = ''
  }
  function reset() {
    keys.clear()
    clearStick()
    viewId = -1
    charge = 0
    for (const id of held.keys()) $(id).classList.remove('held')
    held.clear()
  }
  function close() {
    reset()
    menu.close()
    screen.focus({ preventScroll: true })
  }
  const tabs = ['jobs', 'garage', 'controls']
  function open(tab = 'jobs') {
    reset()
    if (!menu.open) menu.showModal()
    for (const t of tabs) $(t).classList.toggle('selected', tab === t)
    $('wallet').textContent = profile.money + ' G'
    panel.replaceChildren()
    function info(text: string) {
      const p = document.createElement('p')
      p.textContent = text
      panel.append(p)
    }
    function button(title: string, value: string, click: () => void, disabled = false) {
      const btn = document.createElement('button')
      btn.textContent = title
      const badge = document.createElement('span')
      badge.textContent = value
      btn.append(badge)
      btn.disabled = disabled
      btn.onclick = click
      panel.append(btn)
      return btn
    }
    if (tab === 'jobs') {
      info('選ぶと現在のプレイを終了し、スタート地点に移動します。')
      for (const key of Object.keys(jobs) as Mode[]) {
        const b = button(
          jobs[key],
          key === 'free' ? 'リセット' : recordText(key, profile.best[key]),
          () => {
            g.start(key)
            close()
            tone(600)
          },
        )
        b.dataset.job = key
        const label = document.createElement('div')
        label.textContent = tips[key]
        label.className = 'detail'
        b.append(label)
      }
    } else if (tab === 'garage') {
      const locked = !!g.heat || g.mode !== 'free' || !!g.grab
      info(
        locked
          ? '自由探索で手配がないときに利用できます。'
          : '愛車は地図の水色の印です。乗車中でも変更できます。',
      )
      models.forEach((m, i) => {
        const selected = profile.selected === i,
          owned = profile.owned.includes(i)
        button(
          m.name + '　' + Math.round(m.top * 3.6) + ' km/h',
          selected ? '使用中' : owned ? '選ぶ' : m.cost + ' G',
          () => {
            g.garage('buy', i)
            open(tab)
            tone(620)
          },
          locked || selected || (!owned && m.cost > profile.money),
        ).dataset.car = String(i)
      })
      const palette = document.createElement('div')
      palette.id = 'palette'
      panel.append(palette)
      colors.forEach((color, i) => {
        const b = document.createElement('button')
        b.setAttribute('aria-label', ['青', '赤', '緑', '黄', '白', '紫'][i])
        b.style.background = '#' + color.toString(16).padStart(6, '0')
        b.disabled = locked
        if (g.own.paint === i) b.className = 'painted'
        b.onclick = () => {
          g.garage('paint', i)
          open(tab)
          tone(510)
        }
        palette.append(b)
      })
      button(
        '愛車を修理　耐久 ' + Math.ceil(g.own.hp) + '%',
        Math.min(profile.money, 50) + ' G',
        () => {
          g.garage('repair', 0)
          open(tab)
        },
        locked || g.own.hp === 100,
      )
    } else {
      button('サウンド', profile.audio ? 'オン' : 'オフ', () => {
        profile.audio = !profile.audio
        g.onSave()
        updateSound()
        tone(660)
        open(tab)
      })
      panel.append($(mobile ? 'gesture' : 'keyboard').cloneNode(true))
      panel.lastElementChild!.removeAttribute('id')
      info(
        '赤は騎士団、金は目標、水色は愛車。建物や距離を利用して追跡を10秒間振り切ると手配が消えます。',
      )
    }
    if (!saved) info('このブラウザでは記録を保存できません。')
  }
  tabs.forEach((id) => ($(id).onclick = () => open(id)))
  $('resume').onclick = close
  $('pause').onclick = $('map').onclick = () => open()
  menu.onclose = reset
  menu.oncancel = (e) => {
    e.preventDefault()
    close()
  }
  onblur = reset
  document.addEventListener('visibilitychange', () => {
    reset()
    if (document.hidden && !paused()) open()
  })
  window.addEventListener('orientationchange', reset)
  const axis = () => ({
    side: clamp(+keys.has('KeyD') - +keys.has('KeyA') + axisX),
    forward: held.has('brake')
      ? g.ride && g.ride.speed > 0.8
        ? -1
        : 0
      : held.has('gas')
        ? 1
        : clamp(+keys.has('KeyW') - +keys.has('KeyS') + axisY),
    drift: held.has('drift') || keys.has('ShiftLeft') || keys.has('ShiftRight'),
  })
  function act(id: string) {
    if (paused()) return
    if (id === 'enter') g.board()
    if (id === 'magic') g.magic()
    if (id === 'jump') g.jump()
    if (id === 'weapon' && !g.ride && !g.busy) {
      g.sword = !g.sword
      g.say(g.sword ? '剣を装備' : '素手', 0.85)
    }
    if (id === 'dodge') g.roll(axis().side, axis().forward)
    if (id === 'attack') charge = 0.001
  }
  function releaseAttack() {
    if (charge > 0 && !paused()) g.strike(charge > 0.42)
    charge = 0
  }
  const actions: Record<string, string> = {
    KeyF: 'enter',
    KeyE: 'magic',
    KeyQ: 'weapon',
    Space: 'jump',
    KeyJ: 'attack',
    ShiftLeft: 'dodge',
    ShiftRight: 'dodge',
  }
  onkeydown = (e) => {
    if (paused() || e.repeat) return
    if (e.code === 'Escape' || e.code === 'KeyM') {
      e.preventDefault()
      open()
      return
    }
    if (actions[e.code]) {
      e.preventDefault()
      act(actions[e.code])
    }
    keys.add(e.code)
  }
  onkeyup = (e) => {
    keys.delete(e.code)
    if (e.code === 'KeyJ') releaseAttack()
  }
  function moveStick(e: PointerEvent) {
    if (e.pointerId !== stickId) return
    const x = e.clientX - originX,
      y = e.clientY - originY
    const distance = Math.hypot(x, y)
    // A single radial dead zone keeps the angle intact, even with a small drag.
    const dead = stickRadius * 0.09
    const strength = Math.min(1, Math.max(0, (distance - dead) / (stickRadius - dead)))
    const scale = distance > 0 ? strength / distance : 0
    axisX = x * scale
    axisY = -y * scale
    knob.style.transform = `translate(${axisX * stickRadius}px, ${-axisY * stickRadius}px)`
  }
  stick.onpointerdown = (e) => {
    if (stickId !== -1) return
    const r = stick.getBoundingClientRect()
    const cx = r.left + r.width / 2,
      cy = r.top + r.height / 2
    stickRadius = r.width * 0.29
    // Thumb starts on the pad are neutral. Pressing the outer ring still moves immediately.
    const onPad = Math.hypot(e.clientX - cx, e.clientY - cy) <= r.width * 0.25
    originX = onPad ? e.clientX : cx
    originY = onPad ? e.clientY : cy
    stickId = e.pointerId
    stick.setPointerCapture(stickId)
    moveStick(e)
  }
  stick.onpointermove = moveStick
  stick.onlostpointercapture =
    stick.onpointercancel =
    stick.onpointerup =
      (e) => {
        if (stickId === e.pointerId) clearStick()
      }
  for (const b of document.querySelectorAll<HTMLButtonElement>('#actions button')) {
    const id = b.id
    b.onpointerdown = (e) => {
      e.preventDefault()
      if (held.has(id)) return
      held.set(id, e.pointerId)
      b.setPointerCapture(e.pointerId)
      b.classList.add('held')
      act(id)
    }
    b.onlostpointercapture =
      b.onpointercancel =
      b.onpointerup =
        (e) => {
          if (held.get(id) !== e.pointerId) return
          held.delete(id)
          b.classList.remove('held')
          if (id === 'attack') {
            if (e.type === 'pointerup') releaseAttack()
            else charge = 0
          }
        }
  }
  screen.onpointerdown = (e) => {
    if (viewId !== -1 || g.ride) return
    viewId = e.pointerId
    lastX = e.clientX
    lastY = e.clientY
    drag = 0
    screen.setPointerCapture(viewId)
    if (e.pointerType === 'mouse') act('attack')
  }
  screen.onpointermove = (e) => {
    if (e.pointerId !== viewId || g.ride || paused()) return
    const dx = e.clientX - lastX,
      dy = e.clientY - lastY
    lastX = e.clientX
    lastY = e.clientY
    drag += Math.abs(dx) + Math.abs(dy)
    if (drag > 5 && e.pointerType === 'mouse') charge = 0
    g.yaw -= dx * (e.pointerType === 'touch' ? 0.009 : 0.005)
    pitch = Math.max(0.04, Math.min(0.95, pitch + dy * 0.004))
  }
  screen.onpointerup = (e) => {
    if (viewId !== e.pointerId) return
    viewId = -1
    if (e.pointerType === 'mouse') releaseAttack()
  }
  screen.onlostpointercapture = screen.onpointercancel = (e) => {
    if (viewId === e.pointerId) {
      viewId = -1
      if (e.pointerType === 'mouse') charge = 0
    }
  }
  function input(dt: number) {
    if (charge > 0) {
      charge += dt
      if (charge > 0.42) releaseAttack()
    }
    if (!g.ride) g.yaw += (+keys.has('ArrowLeft') - +keys.has('ArrowRight')) * dt * 2
    return axis()
  }
  const ctx = ($('map') as HTMLCanvasElement).getContext('2d')!
  let mapDraw = -1
  function map(target: Point | null) {
    if (g.time - mapDraw < 0.07) return
    mapDraw = g.time
    ctx.fillStyle = '#15516f'
    ctx.fillRect(0, 0, 200, 200)
    ctx.save()
    ctx.translate(100, 100)
    ctx.rotate(g.yaw)
    ctx.scale(0.76, 0.76)
    ctx.translate(-g.x, -g.z)
    ctx.fillStyle = '#33526b'
    ctx.fillRect(-255, -255, 510, 510)
    ctx.fillStyle = '#8ca9b8'
    for (let i = -250; i <= 250; i += 50) {
      ctx.fillRect(i - 6, -255, 12, 510)
      ctx.fillRect(-255, i - 6, 510, 12)
    }
    if (g.mode === 'race') {
      ctx.beginPath()
      ctx.moveTo(raceStart.x, raceStart.z)
      for (const gate of route) ctx.lineTo(gate.x, gate.z)
      ctx.strokeStyle = '#2660de'
      ctx.lineWidth = 5
      ctx.stroke()
    }
    const dot = (p: Point, color: string, pin = false, size = 6) => {
      const f = pin ? Math.min(1, 114 / Math.max(1, distance(g, p))) : 1
      ctx.fillStyle = color
      ctx.strokeStyle = '#132331'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(g.x + (p.x - g.x) * f, g.z + (p.z - g.z) * f, size, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    if (!g.solo) {
      if (g.own !== g.ride) dot(g.own, '#54ffff', true)
      for (const c of g.cars) if (c.police && !c.stolen) dot(c, '#ff536e')
      for (const n of g.people) if (n.role !== 'civil' && n.hp > 0) dot(n, '#ff4053', false, 5)
      if (g.roadblock) dot(g.roadblock, '#ff932b', false, 10)
    }
    if (target) dot(target, '#ffd045', true, 8)
    ctx.restore()
    ctx.fillStyle = 'white'
    ctx.beginPath()
    ctx.moveTo(100, 87)
    ctx.lineTo(109, 109)
    ctx.lineTo(100, 105)
    ctx.lineTo(91, 109)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
  function draw(target: Point | null, proj: { x: number; y: number; z: number } | null) {
    const car = g.ride,
      near = !car && !g.solo ? g.near() : null,
      dist = target ? Math.round(distance(g, target)) : 0
    const prompt = car ? '降りる' : near ? g.label(near) : ''
    let subtitle = g.heat
      ? '追跡を振り切れ'
      : car
        ? 'Ⅱ からチャレンジ'
        : g.own.paint === 0
          ? '青は愛車・赤は奪取'
          : '水色の印が愛車'
    if (g.mode === 'delivery')
      subtitle = car !== g.red ? '赤い車を奪え' : g.heat ? '騎士団から逃げろ' : '港へ届けろ'
    if (g.mode === 'race') {
      const turn = [3, 4, 8].includes(g.checkpoint) && dist < 40
      subtitle = g.checkpoint + 1 + '/10　' + (turn ? '右折 ↱' : g.elapsed.toFixed(1) + ' 秒')
    }
    if (g.mode === 'fight')
      subtitle =
        '残り ' + g.people.filter((n) => n.hp > 0).length + ' 人　' + Math.floor(g.elapsed) + ' 秒'
    if (g.mode === 'drift')
      subtitle =
        (dist > 42 ? '円内に戻ろう' : Math.floor(g.points) + ' pt ×' + g.multiplier) +
        '　' +
        Math.ceil(60 - g.elapsed) +
        '秒'
    if (g.mode === 'escape') subtitle = '追跡を振り切れ'
    html(
      'quest',
      '<b>' +
        jobs[g.mode] +
        (target && g.mode !== 'drift' ? '　' + dist + ' m' : '') +
        '</b>' +
        subtitle,
    )
    html(
      'status',
      '<small>' +
        '★'.repeat(g.heat) +
        '☆'.repeat(5) +
        '</small>　' +
        (g.heat
          ? g.detected
            ? '追跡中'
            : 'あと ' + Math.ceil(10 - g.escape) + '秒'
          : profile.money + ' G') +
        '<br>HP <i><em style="width:' +
        Math.max(0, Math.ceil(g.hp)) +
        '%"></em></i> ' +
        Math.max(0, Math.ceil(g.hp)),
    )
    if (mobile) {
      $('enter').hidden = g.solo || (!car && !near) || !!g.grab
      html('enter', prompt)
      for (const id of ['drift', 'gas', 'brake']) $(id).hidden = !car
      for (const id of ['attack', 'magic', 'jump', 'dodge', 'weapon']) $(id).hidden = !!car
      html('magic', g.cool > 0 ? Math.ceil(g.cool) + '秒' : '風魔法')
      html('jump', g.glide ? '解除' : g.vy !== 0 ? '滑空' : '跳ぶ')
      html('weapon', g.sword ? '素手' : '剣へ')
      html('attack', g.sword ? '斬る' : '殴る')
    }
    $('hint').hidden = mobile && !car
    html(
      'hint',
      car
        ? Math.round(Math.abs(car.speed) * 3.6) +
            ' km/h　耐久 ' +
            Math.ceil(car.hp) +
            '%' +
            (mobile || g.solo ? '' : '　F 降車')
        : near
          ? 'F　' + prompt
          : g.glide
            ? 'Space　滑空解除'
            : (g.sword ? '剣' : '素手') + '　J 攻撃　Q 切替　E 風魔法',
    )
    const info =
      g.countdown > 0
        ? String(Math.ceil(g.countdown))
        : g.noticeTime > 0
          ? g.notice
          : g.attack > 0 && !g.sword && g.impact > 0
            ? g.move === 'power'
              ? '強打！'
              : g.combo + ' HIT'
            : ''
    $('toast').hidden = !info
    html('toast', info)
    $('damage').style.opacity = String(Math.max(0, g.flash * 4))
    const marker = $('target')
    marker.hidden = !proj || dist < 3 || (g.mode === 'drift' && dist < 42)
    if (proj && !marker.hidden) {
      if (proj.z > 1 || Math.abs(proj.x) > 0.92) {
        const right = proj.z > 1 ? proj.x < 0 : proj.x > 0
        html('target', (right ? '' : '◀ ') + dist + ' m' + (right ? ' ▶' : ''))
        marker.style.left = right ? '90%' : '10%'
        marker.style.top = '51%'
      } else {
        html('target', dist + ' m<br>▼')
        marker.style.left = 50 + proj.x * 50 + '%'
        marker.style.top = Math.max(18, Math.min(80, 50 - proj.y * 50)) + '%'
      }
    }
    map(target)
  }
  return {
    input,
    paused,
    draw,
    get pitch() {
      return pitch
    },
  }
}
