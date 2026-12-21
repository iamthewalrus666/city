import { lower, mapPoint, type Pos, type Station } from './station'
import { places, type Place } from './station-routes'

const get = (id: string) => document.getElementById(id)!
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))
const common = new Set([
  'clock',
  'nw',
  'sw',
  'foyer',
  'crossing',
  'acta',
  'arts',
  'gardens',
  'walk',
  'wc1',
  'wc2',
])
const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .toLocaleLowerCase('ja')
    .replace(/\s/g, '')
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))

// Drawing and hit-testing always use this exact viewport, including the mobile
// layout. Zoom follows the pointer on desktop and the selected place on touch.
export class Atlas {
  down = false
  x = 0
  z = 11.5
  zoom = 1
  dragged = false
  matches = places
  private kind = get('route-kind') as HTMLSelectElement
  private query = get('route-query') as HTMLInputElement
  get size() {
    return (this.down ? 132 : 140) / this.zoom
  }
  get anchors() {
    return this.matches.filter(
      (p) =>
        lower(p) === this.down &&
        (this.matches !== places ||
          this.zoom > 1.2 ||
          p.group === 'gate' ||
          p.group === 'line' ||
          p.group === 'arrive' ||
          common.has(p.id)),
    )
  }
  reset(down: boolean) {
    this.down = down
    this.zoom = 1
    this.x = 0
    this.z = down ? -106.5 : 11.5
  }
  point(plan: HTMLCanvasElement, ev: MouseEvent) {
    const r = plan.getBoundingClientRect()
    return {
      x: this.x + ((ev.clientX - r.left) / r.width - 0.5) * this.size,
      z: this.z + ((ev.clientY - r.top) / r.height - 0.5) * this.size,
    }
  }
  private move(x: number, z: number) {
    const r = (this.down ? 132 : 140) * 0.5 - this.size * 0.5
    this.x = clamp(x, -r, r)
    this.z = clamp(z, (this.down ? -106.5 : 11.5) - r, (this.down ? -106.5 : 11.5) + r)
  }
  reveal(p: Pos) {
    if (lower(p) !== this.down) this.reset(lower(p))
    this.move(p.x, p.z)
  }
  bind(
    plan: HTMLCanvasElement,
    sim: Station,
    guide: { target?: Place },
    redraw: () => void,
    open: () => boolean,
  ) {
    const render = () => {
      ;(get('map-in') as HTMLButtonElement).disabled = this.zoom >= 4
      ;(get('map-out') as HTMLButtonElement).disabled = this.zoom <= 1
      plan.classList.toggle('pan', this.zoom > 1)
      redraw()
    }
    const zoom = (factor: number, point?: Pos) => {
      const old = this.zoom
      this.zoom = clamp(old * factor, 1, 4)
      const dest =
        guide.target && lower(guide.target) === this.down ? guide.target : mapPoint(sim.player)
      if (point) {
        const k = old / this.zoom
        this.move(point.x + (this.x - point.x) * k, point.z + (this.z - point.z) * k)
      } else if (old === 1 && lower(dest) === this.down) this.reveal(dest)
      else this.move(this.x, this.z)
      render()
    }
    get('map-out').onclick = () => zoom(0.5)
    get('map-in').onclick = () => zoom(2)
    get('map-reset').onclick = () => {
      this.reset(this.down)
      render()
    }
    get('map-locate').onclick = () => {
      const p = mapPoint(sim.player)
      this.reset(lower(p))
      this.zoom = 2.5
      this.reveal(p)
      render()
    }
    let pan: { x: number; z: number; id: number; u: number; v: number } | undefined
    plan.onpointerdown = (e) => {
      this.dragged = false
      if (!open() || this.zoom === 1 || !e.isPrimary) return
      pan = { x: this.x, z: this.z, id: e.pointerId, u: e.clientX, v: e.clientY }
      plan.setPointerCapture(e.pointerId)
    }
    plan.onpointermove = (e) => {
      if (!pan || pan.id !== e.pointerId) return
      const dx = pan.u - e.clientX,
        dy = pan.v - e.clientY
      if (!this.dragged && Math.hypot(dx, dy) < 5) return
      this.dragged = true
      const scale = this.size / plan.getBoundingClientRect().width
      this.move(pan.x + dx * scale, pan.z + dy * scale)
      redraw()
    }
    plan.onpointercancel = plan.onlostpointercapture = () => {
      pan = undefined
    }
    plan.onwheel = (e) => {
      if (!open()) return
      e.preventDefault()
      zoom(e.deltaY < 0 ? 1.32 : 1 / 1.32, this.point(plan, e))
    }
    const filter = () => {
      const q = normalize(this.query.value)
      const kind = this.kind.value
      this.matches =
        !kind && !q
          ? places
          : places.filter(
              (p) =>
                (!kind || p.group === kind || (kind === 'line' && p.group === 'arrive')) &&
                normalize(
                  p.name +
                    p.detail +
                    p.badge +
                    (p.group === 'line' ? '号線' : '') +
                    (lower(p) ? '1F' : '2F'),
                ).includes(q),
            )
      const menu = get('route-places')
      const ids = new Set(this.matches.map((t) => t.id))
      for (const b of Array.from(menu.querySelectorAll('button')))
        b.hidden = !ids.has(b.dataset.destination!)
      menu.scrollTop = 0
      menu.classList.toggle('empty', !ids.size)
      get('route-count').textContent = String(ids.size)
      if (this.matches.length && !this.matches.some((t) => lower(t) === this.down))
        this.reset(!this.down)
      if (this.matches.length === 1) this.reveal(this.matches[0])
      render()
    }
    this.kind.onchange = filter
    this.query.oninput = filter
    this.query.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing && this.matches.length) {
        const selected = this.matches[0]
        this.query.blur()
        document
          .querySelector<HTMLButtonElement>('[data-destination="' + selected.id + '"]')
          ?.click()
      }
    }
    return {
      render,
      start: () => {
        pan = undefined
        this.dragged = false
        this.query.value = this.kind.value = ''
        this.reset(lower(mapPoint(sim.player)))
        filter()
      },
    }
  }
}
