export function bindPad(stick: HTMLElement) {
  const knob = stick.querySelector('i')!
  let stickId = -1,
    originX = 0,
    originY = 0,
    stickRadius = 0,
    axisX = 0,
    axisY = 0
  function clearStick() {
    stickId = -1
    axisX = axisY = 0
    knob.style.transform = ''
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
  return {
    clear: clearStick,
    get x() {
      return axisX
    },
    get y() {
      return axisY
    },
  }
}
