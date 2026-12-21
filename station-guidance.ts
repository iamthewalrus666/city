import type { Atlas } from './station-atlas'
import * as T from 'three'
import { Guide, places, placeName, facility, type Place } from './station-routes'
import { type Station, type Pos, dist, lower, worldPoint, mapPoint } from './station'
import { inCoach } from './station-train'

const $ = (id: string) => document.getElementById(id)!
const colors: Record<string, string> = {
  line: '#813b55',
  gate: '#006557',
  city: '#245486',
  hall: '#925815',
  arrive: '#5d546c',
  shop: '#A2375B',
}
function heading(guide: Guide) {
  const points = guide.journey?.points
  if (!points) return '通路に戻ると再案内します'
  if (inCoach(points[0])) return '乗降口からホームへ'
  for (const [i, p] of points.entries()) {
    if (p.gate) return p.gate.name + 'を通る'
    if (p.passage) return facility(p.passage) + (lower(points[i + 1]) ? '  ↓ 1F' : '  ↑ 2F')
  }
  return 'この階で目的地へ'
}

export function drawRoute(
  c: CanvasRenderingContext2D,
  down: boolean,
  full: boolean,
  guide: Guide,
  atlas?: Atlas,
) {
  const points = guide.journey?.points
  c.save()
  if (points) {
    c.beginPath()
    c.lineCap = c.lineJoin = 'round'
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i]
      if (lower(a) !== down || lower(b) !== down || a.passage) continue
      c.moveTo(a.x, a.z)
      c.lineTo(b.x, b.z)
    }
    c.strokeStyle = '#382e44'
    c.lineWidth = full ? 1.5 : 1.3
    c.stroke()
    c.strokeStyle = '#ffbf38'
    c.lineWidth = full ? 0.91 : 0.78
    c.stroke()
    for (const p of points) {
      if (lower(p) !== down || !p.passage) continue
      c.beginPath()
      c.arc(p.x, p.z, 1.65, 0, Math.PI * 2)
      c.strokeStyle = '#ffa935'
      c.lineWidth = 0.6
      c.stroke()
    }
  }
  const pins = atlas?.anchors ?? []
  if (guide.target) {
    if (pins.includes(guide.target)) pins.splice(pins.indexOf(guide.target), 1)
    pins.push(guide.target)
  }
  for (const t of pins) {
    const selected = t === guide.target
    if (lower(t) !== down || (!full && !selected)) continue
    const radius =
      (selected ? 2.75 : t.group === 'shop' ? 1.65 : 2.04) / Math.sqrt(atlas?.zoom ?? 1)
    c.beginPath()
    c.arc(t.x, t.z, radius, 0, Math.PI * 2)
    c.fillStyle = selected ? '#ffd166' : colors[t.group]
    c.fill()
    c.strokeStyle = selected ? '#57331e' : '#fffaed'
    c.lineWidth = selected ? 0.48 : 0.25
    c.stroke()
    c.fillStyle = selected ? '#36202a' : '#fff'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold ' + radius * (t.badge.length === 1 ? 1.36 : 0.85) + 'px system-ui'
    c.fillText(t.badge, t.x, t.z + 0.05)
  }
  c.restore()
}

// The trail samples a single continuous floor segment. Never join 1F and 2F
// coordinate spaces with a line across a wall or down the middle of a track.
function guidanceTrail(scene: T.Scene) {
  const geom = new T.BufferGeometry()
  geom.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        -0.235, 0, 0.15, 0, 0, -0.12, 0.235, 0, 0.15, 0.235, 0, 0.025, 0, 0, -0.255, -0.235, 0,
        0.025,
      ],
      3,
    ),
  )
  geom.setIndex([0, 1, 5, 5, 1, 4, 1, 2, 3, 1, 3, 4])
  const mesh = new T.InstancedMesh(
    geom,
    new T.MeshBasicMaterial({
      color: 0xffb72e,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
    10,
  )
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.visible = false
  scene.add(mesh)
  const transform = new T.Object3D()
  return (guide: Guide, sim: Station, hidden: boolean) => {
    const points = guide.journey?.points
    mesh.visible = false
    if (hidden || !points || sim.player.stair) return
    let offset = 1.04 + ((sim.time * 0.56) % 1.16)
    mesh.count = 0
    for (let i = 1; i < points.length && mesh.count < 10; i++) {
      const a = i === 1 ? sim.player : points[i - 1],
        b = points[i]
      if (points[i - 1].passage || lower(a) !== lower(b)) break
      const d = dist(a, b)
      if (d < 0.001) continue
      transform.rotation.y = Math.atan2(a.x - b.x, a.z - b.z)
      const world = worldPoint(a)
      while (offset <= d && mesh.count < 10) {
        transform.position.set(
          a.x + ((b.x - a.x) * offset) / d,
          world.y + 0.055,
          world.z + ((b.z - a.z) * offset) / d,
        )
        transform.updateMatrix()
        mesh.setMatrixAt(mesh.count++, transform.matrix)
        offset += 1.16
      }
      offset -= d
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.visible = mesh.count > 0
  }
}

export function makeGuide(scene: T.Scene, sim: Station, close: () => void, show: (p: Pos) => void) {
  const guide = new Guide()
  const trail = guidanceTrail(scene)
  const menu = $('route-places'),
    summary = $('route-summary'),
    lift = $('route-lift') as HTMLInputElement
  const arrow = $('route-arrow'),
    action = $('route-action'),
    banner = $('route-banner'),
    name = $('route-title')
  const choices = new Map<Place, HTMLButtonElement>()
  const search = (p: Place) => {
    guide.select(p, sim)
    sim.onSound(620, 0.08)
    show(p)
    preview()
    choices.get(p)?.scrollIntoView({ block: 'nearest' })
  }
  function preview() {
    summary.textContent = guide.target
      ? placeName(guide.target) +
        '　' +
        (guide.journey ? '約' + Math.ceil(guide.journey.distance) + ' m' : '') +
        '\n' +
        heading(guide)
      : '地図の印かリストから選択\n拡大後はドラッグで移動'
    $('route-clear').hidden = !guide.target
    $('route-return').textContent = guide.target ? '案内を開始　→' : '地図を閉じる'
    for (const [p, b] of choices) b.setAttribute('aria-pressed', String(guide.target === p))
  }
  for (const t of places) {
    const button = document.createElement('button')
    button.type = 'button'
    button.dataset.destination = t.id
    button.dataset.group = t.group
    if (t.name.length > 5) button.className = 'long-place'
    const visit = t.id === '2' ? '\n車内見学' : ''
    button.setAttribute('aria-label', placeName(t) + visit + ' ' + (lower(t) ? '1F' : '2F'))
    button.title = t.detail
    const badge = document.createElement('b')
    badge.style.backgroundColor = colors[t.group]
    badge.textContent = t.badge
    const destination = document.createElement('span')
    destination.textContent = t.name + visit
    const floor = document.createElement('small')
    floor.textContent = lower(t) ? '1F' : '2F'
    button.append(badge, destination, floor)
    button.onclick = () => search(t)
    menu.appendChild(button)
    choices.set(t, button)
  }
  $('route-return').onclick = close
  $('route-clear').onclick = () => {
    guide.cancel()
    show(mapPoint(sim.player))
    preview()
  }
  $('route-stop').onclick = () => {
    guide.cancel()
    banner.hidden = true
  }
  lift.onchange = () => {
    guide.liftFirst = lift.checked
    if (guide.target) search(guide.target)
  }
  const choose = (plan: HTMLCanvasElement, e: MouseEvent, atlas: Atlas) => {
    if (atlas.dragged) return
    const click = atlas.point(plan, e)
    const nearest = atlas.anchors.sort((a, b) => dist(click, a) - dist(click, b))[0]
    if (
      nearest &&
      dist(click, nearest) <=
        Math.max(
          2.5 / Math.sqrt(atlas.zoom),
          (13 * atlas.size) / plan.getBoundingClientRect().width,
        )
    )
      search(nearest)
  }
  function update(hidden = false) {
    guide.update(sim)
    trail(guide, sim, hidden)
    const points = guide.journey?.points
    const active = guide.target
    banner.hidden = !active
    if (!active) return
    const text =
      placeName(active) + (guide.journey ? '　' + Math.ceil(guide.journey.distance) + ' m' : '')
    const instruction = heading(guide)
    if (name.textContent !== text) name.textContent = text
    if (action.textContent !== instruction) action.textContent = instruction
    if (!points) return
    const a = sim.player
    let dir = 0
    if (a.stair) {
      dir = lower(points[1]) ? a.stair.dir : -a.stair.dir
      dir = (-dir * Math.PI) / 2
    } else {
      const stop = points.findIndex((p) => !!p.passage)
      const b =
        points.find((p, i) => (stop < 0 || i <= stop) && dist(a, p) > 1.1) ??
        points[stop < 0 ? points.length - 1 : stop]
      dir =
        b?.passage && dist(a, b) < 1.1
          ? ((lower(a) ? 1 : -1) * b.passage.dir * Math.PI) / 2
          : Math.atan2(b.x - a.x, a.z - b.z)
    }
    arrow.style.transform = 'rotate(' + (dir + sim.camera) + 'rad)'
  }
  return { guide, preview, choose, update, search }
}
