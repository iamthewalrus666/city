type Contact = { clientX: number; clientY: number }
export function bindPad(stick: HTMLElement, outerSprint = false) {
  const knob = stick.querySelector('i')!
  let pointer: number | null = null,
    touch: number | null = null
  let originX = 0,
    originY = 0,
    radius = 0,
    width = 0,
    sprint = false,
    axisX = 0,
    axisY = 0
  // Last contact point and the origin's offset from the stick centre, so a
  // resize (mobile toolbar show/hide) can re-anchor instead of dropping input.
  let lastX = 0,
    lastY = 0,
    offsetX = 0,
    offsetY = 0
  stick.classList.add('thumbpad')
  for (let i = 0; i < 8; i++) {
    const mark = document.createElement('span')
    mark.style.transform = 'rotate(' + i * 45 + 'deg)'
    stick.append(mark)
  }
  function clear() {
    pointer = touch = null
    sprint = false
    axisX = axisY = 0
    knob.style.transform = ''
    stick.classList.remove('held')
  }
  function move(p: Contact) {
    lastX = p.clientX
    lastY = p.clientY
    const dx = p.clientX - originX,
      dy = p.clientY - originY
    const length = Math.hypot(dx, dy)
    // Leave a full walking band before the arrows. Separate thresholds avoid
    // flickering between speeds while the thumb turns along the rim.
    sprint = outerSprint && length >= width * (sprint ? 0.29 : 0.35)
    const dead = 2
    // Use identical vectors for the knob and locomotion. Full travel takes a short thumb stroke.
    const strength = Math.min(1, Math.max(0, (length - dead) / (radius * 0.78 - dead)))
    const factor = length > 0 ? strength / length : 0
    axisX = dx * factor
    axisY = -dy * factor
    knob.style.transform =
      'translate(-50%, -50%) translate3d(' + axisX * radius + 'px,' + -axisY * radius + 'px,0)'
  }
  function start(p: Contact) {
    const r = stick.getBoundingClientRect()
    const cx = r.left + r.width / 2,
      cy = r.top + r.height / 2
    radius = (Math.min(stick.clientWidth, stick.clientHeight) - knob.offsetWidth) / 2
    // Thumb on the disc: relative drag. On the arrow ring: absolute direction, even on a hold.
    width = r.width
    const ring = Math.hypot(p.clientX - cx, p.clientY - cy) >= width * (outerSprint ? 0.24 : 0.32)
    originX = ring ? cx : p.clientX
    originY = ring ? cy : p.clientY
    offsetX = originX - cx
    offsetY = originY - cy
    stick.classList.add('held')
    move(p)
  }
  function reanchor() {
    if (pointer === null && touch === null) return
    const r = stick.getBoundingClientRect()
    if (!r.width) return
    const scale = width ? r.width / width : 1
    radius = (Math.min(stick.clientWidth, stick.clientHeight) - knob.offsetWidth) / 2
    width = r.width
    originX = r.left + r.width / 2 + offsetX * scale
    originY = r.top + r.height / 2 + offsetY * scale
    offsetX *= scale
    offsetY *= scale
    move({ clientX: lastX, clientY: lastY })
  }

  // Track the original finger. Safari may lose pointer capture during a second touch.
  // A touch sequence takes priority over the corresponding compatibility pointer events.
  const opts = { capture: true, passive: false }
  stick.addEventListener(
    'touchstart',
    (e) => {
      if (e.cancelable) e.preventDefault()
      if (touch !== null) return
      const finger = e.changedTouches[0]
      if (!finger) return
      touch = finger.identifier
      pointer = null
      start(finger)
    },
    opts,
  )
  function updateTouch(e: TouchEvent) {
    if (touch === null) return
    for (const finger of Array.from(e.changedTouches)) {
      if (finger.identifier !== touch) continue
      if (e.cancelable) e.preventDefault()
      if (e.type === 'touchmove') move(finger)
      else clear()
      break
    }
  }
  for (const name of ['touchmove', 'touchend', 'touchcancel'] as const)
    document.addEventListener(name, updateTouch, opts)

  stick.addEventListener('pointerdown', (e) => {
    if (touch !== null || pointer !== null || e.button !== 0) return
    pointer = e.pointerId
    start(e)
  })
  window.addEventListener(
    'pointermove',
    (e) => {
      if (pointer === e.pointerId) move(e)
    },
    true,
  )
  for (const name of ['pointerup', 'pointercancel'] as const)
    window.addEventListener(
      name,
      (e) => {
        if (pointer === e.pointerId) clear()
      },
      true,
    )
  window.addEventListener('blur', clear)
  window.addEventListener('pagehide', clear)
  window.addEventListener('orientationchange', clear)
  window.addEventListener('resize', reanchor)
  document.addEventListener('visibilitychange', clear)
  stick.oncontextmenu = (e) => e.preventDefault()
  return {
    clear,
    get sprint() {
      return sprint
    },
    get x() {
      return axisX
    },
    get y() {
      return axisY
    },
  }
}
