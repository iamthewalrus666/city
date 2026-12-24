// Adaptive quality affects only the WebGL buffer. DOM controls and the map stay sharp.
export class FrameBudget {
  target: 30 | 60 = 60
  quality = 1
  private elapsed = 0
  private frames = 0
  private pressure = 0
  private reserve = 0
  private deadline = 0

  reset() {
    this.deadline = this.elapsed = this.frames = this.pressure = this.reserve = 0
  }
  shouldDraw(now: number) {
    if (this.deadline && now < this.deadline - 1.1) return false
    const interval = 1000 / this.target
    this.deadline = (!this.deadline || now - this.deadline > interval ? now : this.deadline) + interval
    return true
  }
  sample(ms: number) {
    if (ms <= 0 || ms > 1000) return false
    this.elapsed += ms
    this.frames++
    if (this.elapsed < 950) return false
    const mean = this.elapsed / this.frames
    const ideal = 1000 / this.target
    this.frames = this.elapsed = 0
    const old = this.quality
    // Narrow hysteresis: at 1.22 the budget never reacted to a steady
    // 55 FPS (18ms vs 16.7ms ideal); 1.06/1.01 still needs two ~1s
    // windows of pressure, so single spikes cannot drop quality.
    this.pressure = mean > ideal * 1.06 ? this.pressure + 1 : 0
    this.reserve = mean < ideal * 1.01 ? this.reserve + 1 : 0
    if (this.pressure >= 2) {
      this.quality = Math.max(0.6, old - 0.1)
      this.pressure = 0
    } else if (this.reserve >= 6) {
      this.quality = Math.min(1, old + 0.05)
      this.reserve = 0
    }
    return old !== this.quality
  }
}

function stats(values: number[]) {
  if (!values.length) return '—'
  values.sort((a, b) => a - b)
  const q = (p: number) => values[Math.ceil(p * values.length) - 1].toFixed(1)
  return q(0.5) + ' / ' + q(0.95)
}

// Local, opt-in measurements only. Limit retained samples to one minute.
export function frameMeter(label: HTMLElement) {
  type Sample = { at: number; dt: number; sim: number; route: number; touch: number }
  let samples: Sample[] = [],
    paint = 0,
    input = -1
  function touch() {
    if (!label.hidden && input < 0) input = performance.now()
  }
  for (const name of ['pointerdown', 'pointermove', 'touchstart', 'touchmove']) {
    document.addEventListener(name, touch, { passive: true, capture: true })
  }
  return {
    reset() {
      samples = []
      paint = 0
      input = -1
    },
    record(
      at: number,
      dt: number,
      sim: number,
      route: number,
      calls: number,
      width: number,
      height: number,
      scene: string,
    ) {
      if (label.hidden || dt <= 0) return
      samples.push({
        at,
        dt,
        sim,
        route,
        touch: input < 0 ? -1 : Math.max(0, performance.now() - input),
      })
      input = -1
      if (at - paint < 950) return
      paint = at
      samples = samples.filter((f) => f.at >= at - 60000)
      const durations = samples.map((f) => f.dt)
      const mean = durations.reduce((a, b) => a + b, 0) / samples.length
      label.textContent =
        scene +
        '   ' +
        (1000 / mean).toFixed(1) +
        ' FPS    ' +
        width +
        '×' +
        height +
        '\n' +
        calls +
        ' draws   ' +
        samples.length +
        ' frames   ' +
        durations.filter((t) => t > 50).length +
        ' >50ms' +
        '\nms  中央 / 95%   ' +
        stats(durations) +
        '\n処理 ' +
        stats(samples.map((f) => f.sim)) +
        '   経路 ' +
        stats(samples.map((f) => f.route).filter((t) => t > 0)) +
        '\n入力 → 描画 ' +
        stats(samples.map((f) => f.touch).filter((t) => t >= 0))
    },
  }
}
