import '@fontsource/cinzel/latin-600.css'
import './style.css'
import {
  Game,
  Actor,
  Car,
  height,
  distance,
  colors,
  loadProfile,
  saveProfile,
  arena,
  driftCenter,
  port,
  route,
} from './game'
import { interfaceFor } from './ui'
import * as T from 'three'
const $ = (id: string) => document.getElementById(id)!,
  modal = $('guide') as HTMLDialogElement
// Primary-pointer coarseness, not mere touch support: touchscreen laptops
// report a fine pointer and should keep desktop quality and hints.
const mobile = matchMedia('(pointer: coarse)').matches
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
if (mobile) {
  document.body.classList.add('mobile')
  $('pause').textContent = 'Ⅱ'
  $('pause').setAttribute('aria-label', '一時停止')
}
$('full').hidden = !document.fullscreenEnabled
const profile = loadProfile()
let sound = profile.audio,
  ac: AudioContext
function tone(f = 520, d = 0.2) {
  if (!sound || !window.AudioContext) return
  try {
    ac ??= new AudioContext()
  } catch {
    return
  }
  // Autoplay policy / iOS interruptions can leave the context suspended;
  // currentTime then never advances and every tone is silently lost.
  if (ac.state === 'suspended') ac.resume().catch(() => {})
  const o = ac.createOscillator(),
    g = ac.createGain()
  o.frequency.value = f
  g.gain.value = 0.08
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + d)
  o.connect(g).connect(ac.destination)
  o.start()
  o.stop(ac.currentTime + d)
}
function audioIcon() {
  $('waves').setAttribute('d', sound ? 'M15 8q3 3 0 6m3-9q6 6 0 12' : 'M14 8l7 7m0-7l-7 7')
}
audioIcon()
$('audio').onclick = () => {
  profile.audio = sound = !sound
  audioIcon()
  saveProfile(profile)
  tone()
}
$('full').onclick = () => {
  const request = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen()
  request?.catch(() => {})
}
$('reset').onclick = () => {
  location.hash = ''
  location.reload()
}
$('help').onclick = () => {
  tone()
  modal.showModal()
}
$('back').onclick = () => modal.close()
$('start').onclick = () => {
  tone()
  const canvas = document.createElement('canvas')
  if (!canvas.getContext('webgl2', { antialias: !mobile })) {
    $('start').textContent = 'WebGL 2 が必要です'
    return
  }
  $('home').hidden = true
  $('hud').hidden = false
  game(canvas)
}
function game(canvas: HTMLCanvasElement) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(61, 1, 0.12, 800),
    renderer = new T.WebGLRenderer({ canvas, antialias: !mobile })
  const screen = renderer.domElement
  document.body.prepend(screen)
  let quality = 1
  const resize = () => {
    renderer.setPixelRatio(
      Math.min(
        mobile ? 1.5 : 1,
        devicePixelRatio,
        Math.sqrt((mobile ? 1100000 : 2000000) / (innerWidth * innerHeight)),
      ) * quality,
    )
    renderer.setSize(screen.clientWidth, screen.clientHeight, false)
    cam.aspect = screen.clientWidth / screen.clientHeight
    cam.updateProjectionMatrix()
  }
  onresize = resize
  resize()
  scene.background = new T.Color(0x76ccff)
  scene.fog = new T.FogExp2(0xbdeaff, 0.0047)
  const sun = new T.DirectionalLight(0xffeed2, 2.25)
  sun.position.set(-55, 80, 35)
  const sky = new T.HemisphereLight(0xfffaff, 0xc3caff, 1.86)
  scene.add(sun, sky)
  const { sin, cos, abs, PI, hypot, min, max, round } = Math
  const box = new T.BoxGeometry(),
    ball = new T.SphereGeometry(0.5, 12, 8),
    cone = new T.ConeGeometry(0.5, 1, 8),
    tube = new T.CylinderGeometry(0.5, 0.5, 1, 16)
  const batches = new Map<T.BufferGeometry, Array<[T.Matrix4, T.Color]>>()
  const mats = new Map<number, T.MeshStandardMaterial>()
  function part(
    parent: T.Object3D | null,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    l: number,
    geo: T.BufferGeometry = box,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    if (!mats.has(c))
      mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.72, flatShading: true }))
    const m = new T.Mesh(geo, mats.get(c))
    m.position.set(x, y, z)
    m.scale.set(w, h, l)
    m.rotation.set(rx, ry, rz)
    if (parent) parent.add(m)
    else {
      m.updateMatrix()
      if (!batches.has(geo)) batches.set(geo, [])
      batches.get(geo)!.push([m.matrix, m.material.color])
    }
    return m
  }
  const group = () => {
    const g = new T.Group()
    scene.add(g)
    return g
  }
  const gold = 0xffc04d,
    blue = 0x1652b5,
    white = 0xfff8e2,
    dark = 0x15213b,
    red = 0xed2339
  const floor = height
  const lantern = new T.SphereGeometry(0.5, 8, 6)
  part(null, 0x13bace, 0, -2, 0, 1200, 2, 1200)
  for (let i = 0; i < 120; i++) {
    const a = i * 2.4,
      r = 320 + (i % 4) * 30
    part(null, 0x579aa2, sin(a) * r, -2, cos(a) * r, 100, 55 + (i % 8) * 10, 100, cone)
    part(null, 0xffffff, sin(a) * 280, 65 + (i % 7) * 8, cos(a) * 280, 80, 20, 55, ball)
  }
  for (let i = -5; i <= 5; i++) {
    let x = i * 42
    part(null, white, x, 8, -268, 1, 17, 10, cone, 0, PI / 2)
    part(null, 0x975039, x, 0, -268, 16, 3, 5, ball)
  }
  const roofGeo = new T.ConeGeometry(0.5, 1, 4)
  const blocks: { x: number; z: number; r: number; h: number }[] = []
  for (let k = -5; k <= 5; k++) {
    const z = k * 50,
      y = floor(z)
    part(null, 0x637895, 0, y - 0.15, z, 516, 0.3, 14, box, z > 150 ? -0.264 : 0)
    for (let j = -5; j <= 5; j++) {
      const x = j * 50
      if (j < 5) for (let a = 10; a <= 40; a += 6) part(null, white, x + a, y + 0.02, z, 3, 0.04, 0.18)
      if (k === 5) continue
      const tilt = k >= 3 ? -0.264 : 0
      part(null, 0x637895, x, floor(z + 25) - 0.16, z + 25, 14, 0.3, k >= 3 ? 37.5 : 36.02, box, tilt)
      for (let a = 10; a <= 40; a += 6)
        part(null, white, x, floor(z + a) + 0.02, z + a, 0.18, 0.04, 3, box, tilt)
      if (j === 5) continue
      if (x >= 100 && x < 200 && z >= 50 && z < 150) {
        part(null, 0x495570, x + 25, 0, z + 25, 36, 0.05, 36)
        continue
      }
      if (x === -50 && z === -50) {
        part(null, 0xca9467, -25, 0.01, -25, 36, 0.08, 36)
        continue
      }
      const park = (j + k) % 4 === 0
      part(null, 0xe6d5bd, x + 25, floor(z + 25) - 0.32, z + 25, 36, 0.84, 36, box, tilt)
      if (park) {
        part(null, 0x73bc61, x + 25, floor(z + 25) + 0.05, z + 25, 30, 0.2, 30, box, tilt)
        part(null, 0x42ceed, x + 25, floor(z + 25) + 0.24, z + 25, 13, 0.6, 13, tube)
      }
      for (const dx of [16, 34])
        for (const dz of [16, 34]) {
          const X = x + dx,
            Z = z + dz,
            Y = floor(Z),
            h = 9 + abs((j * 37 + k * 19 + dx * dz) % 13)
          if (!park) {
            blocks.push({ x: X, z: Z, r: 7, h: Y + h + 6 })
            part(null, (j + k) % 2 ? 0xffedcb : 0xffd9bb, X, Y + h / 2 - 1, Z, 14, h + 2, 14)
            if (abs(X) < 85) {
              const facade = X + (dx === 16 ? -7 : 7),
                sign = dx === 16 ? -1 : 1
              part(null, 0x814936, facade, Y + 1.6, Z, 0.26, 3.4, 2.5)
              part(null, 0x985839, facade, Y + 3.2, Z, 0.28, 2.5, 2.5, ball)
              part(null, white, X, Y + 4, Z, 14.5, 0.32, 14.5)
              for (let i = -4; i <= 4; i++)
                part(
                  null,
                  i % 2 ? white : 0xdf5150,
                  facade + sign * 0.8,
                  Y + 3.7,
                  Z + i * 0.55,
                  2,
                  0.18,
                  0.55,
                  box,
                  0,
                  0,
                  -sign * 0.3,
                )
              for (const side of [-4, 4]) {
                part(null, white, facade, Y + 4.8, Z + side, 1, 0.5, 2.75)
                part(null, 0x478149, facade, Y + 5.15, Z + side, 1, 0.48, 2.55)
                part(null, 0xe9688b, facade, Y + 5.4, Z + side, 0.86, 0.24, 2.45)
              }
              if (dz === 16) {
                const lx = facade + sign * 1.55,
                  lz = Z - 6.8,
                  base = floor(lz)
                part(null, dark, lx, base + 2.4, lz, 0.15, 4.8, 0.15)
                part(null, gold, lx, base + 4.45, lz, 0.21, 0.21, 2.3)
                part(null, blue, lx, base + 3.3, lz + 0.63, 0.08, 2.3, 0.84)
                part(null, gold, lx, base + 3.4, lz + 0.63, 0.1, 0.41, 0.41, box, 0.78)
                part(null, 0xffeb95, lx, base + 4.94, lz, 0.62, 0.85, 0.62, lantern)
                part(null, dark, lx, base + 5.47, lz, 0.88, 0.48, 0.88, cone)
              }
            }
            part(null, white, X, Y + h - 1, Z, 15, 0.7, 15)
            part(null, (k + j) % 3 ? blue : 0xc25840, X, Y + h + 2, Z, 21, 7, 21, roofGeo, 0, PI / 4)
            for (let f = 2; f < h - 1; f += 4)
              for (let u = -4; u <= 4; u += 4) {
                part(null, 0x35628b, X + u, Y + f, Z, 1.65, 2.5, 14.1)
                part(null, 0x35628b, X, Y + f, Z + u, 14.1, 2.5, 1.7)
              }
          } else {
            part(null, 0x966346, X, Y + 2, Z, 0.6, 4, 0.6)
            part(null, j % 2 ? 0xf69cb6 : 0x369868, X, Y + 5, Z, 7, 7, 7, ball)
          }
          const tx = X + (dx === 16 ? -7 : 7)
          part(null, 0x815736, tx, Y + 1.5, Z, 0.35, 3, 0.35)
          part(null, 0x3f9961, tx, Y + 4, Z, 3, 6, 3, cone)
        }
    }
  }
  for (const s of [-1, 1]) {
    for (const x of [18, 29, 40]) {
      const h = x === 29 ? 43 : 27
      part(null, white, x * s, h / 2, -275, 13, h, 13, tube)
      for (let i = 5; i < h; i += 6) part(null, 0xe8bd81, x * s, i, -275, 14, 0.6, 14, tube)
      part(null, blue, x * s, h + 9, -275, 16, 20, 16, cone)
      part(null, gold, x * s, h + 20, -275, 0.6, 5, 0.6)
      part(null, red, x * s + 2, h + 21, -275, 4, 2, 0.2)
    }
  }
  for (const pos of [arena, driftCenter]) {
    for (let i = 0; i < 48; i++) {
      const t = (i * PI) / 24,
        r = pos === arena ? 12 : 42
      part(
        null,
        i % 2 ? white : gold,
        pos.x + r * sin(t),
        0.07,
        pos.z + r * cos(t),
        r * 0.11,
        0.04,
        0.35,
        box,
        0,
        t,
      )
    }
  }
  // Crosswalks and traffic lights at the central junctions.
  const signals: { red: T.Mesh; green: T.Mesh; offset: number }[] = []
  for (const x of [-100, -50, 0, 50, 100])
    for (const z of [-200, -150, -100, -50, 0, 50, 100]) {
      if (x === 100 && z === 100) continue
      for (let i = -6; i <= 6; i += 1.5) part(null, 0xd1dbe0, x + i, 0.036, z + 5, 0.7, 0.035, 2)
      const pole = x + (x % 100 === 0 ? -6.75 : 6.75)
      part(null, dark, pole, 2.25, z + 6, 0.14, 4.5, 0.14)
      part(null, dark, pole, 4, z + 6, 0.65, 1.4, 0.45)
      signals.push({
        red: part(scene, 0xeb3649, pole, 4.3, z + 6, 0.42, 0.42, 0.56, ball),
        green: part(scene, 0x31f995, pole, 3.7, z + 6, 0.42, 0.42, 0.56, ball),
        offset: abs(z) / 50,
      })
    }
  const chunksToCull: { mesh: T.InstancedMesh; x: number; z: number }[] = []
  const lanterns: T.MeshStandardMaterial[] = []
  for (const [geo, list] of batches) {
    const chunks = new Map<string, typeof list>()
    for (const pair of list) {
      const e = pair[0].elements,
        key = round(e[12] / 65) + ',' + round(e[14] / 65)
      if (!chunks.has(key)) chunks.set(key, [])
      chunks.get(key)!.push(pair)
    }
    for (const list of chunks.values()) {
      const mat = new T.MeshStandardMaterial({ flatShading: true })
      if (geo === lantern) lanterns.push(mat)
      const mesh = new T.InstancedMesh(geo, mat, list.length)
      list.forEach(([m, c], i) => {
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, c)
      })
      scene.add(mesh)
      if (list.every(([e]) => e.elements[5] < 45 && abs(e.elements[0]) < 90)) {
        const e = list[0][0].elements
        chunksToCull.push({ mesh, x: e[12], z: e[14] })
      }
    }
  }
  function shadow(g: T.Object3D, w: number, l: number) {
    return part(g, 0x374460, 0, 0.045, 0, w, 0.03, l, ball)
  }
  const sim = new Game(profile, blocks)
  sim.beep = tone
  const ui = interfaceFor(sim, screen, mobile, tone, () => {
    sound = profile.audio
    audioIcon()
  })
  const lamps = new T.MeshBasicMaterial({ color: 0xfff7b1 }),
    ruby = new T.MeshBasicMaterial({ color: 0xff2248 })
  function automobile(c: Car) {
    const g = group(),
      paint = new T.MeshStandardMaterial({ color: colors[c.paint], roughness: 0.37, flatShading: true })
    const body = (...args: [number, number, number, number, number, number]) => {
      const m = part(g, blue, ...args)
      m.material = paint
      return m
    }
    const hood = body(0, 0.69, 0, 2.3, 0.65, 4.8)
    shadow(g, 2.6, 5)
    const roof = body(0, 1.57, 0, 1.5, 0.12, 1.7)
    const cabin = part(g, dark, 0, 1.08, 0, 2, 1, 3.7, ball)
    part(g, dark, 0, 0.52, 2.41, 2, 0.34, 0.08)
    const spoiler = body(0, 1.15, 2, 2.45, 0.1, 0.46)
    part(g, gold, 0, 0.8, 2.42, 0.51, 0.22, 0.05)
    const doors: T.Group[] = [],
      wheels: T.Mesh[] = [],
      beams: T.Mesh[] = []
    for (const s of [-1, 1]) {
      const door = new T.Group()
      door.position.set(s * 1.14, 0.88, -0.88)
      g.add(door)
      doors.push(door)
      part(door, dark, 0, 0, 0.8, 0.12, 0.52, 1.6).material = paint
      part(door, white, s * 0.08, 0.08, 1.25, 0.04, 0.07, 0.29)
      for (const t of [-1, 1]) {
        const wheel = part(g, 0x10162a, s * 1.12, 0.45, t * 1.53, 0.91, 0.29, 0.91, tube, 0, 0, PI / 2)
        wheels.push(wheel)
        part(g, gold, s * 1.28, 0.45, t * 1.53, 0.59, 0.04, 0.59, tube, 0, 0, PI / 2)
      }
      const tail = part(g, red, s * 0.74, 0.86, 2.42, 0.67, 0.13, 0.04)
      tail.material = tail.material.clone()
      tail.material.emissive.setHex(0xaa0812)
      const light = part(g, white, s * 0.74, 0.86, -2.42, 0.67, 0.16, 0.04)
      const beam = part(g, gold, s * 0.82, 0.095, -5, 2.4, 0.025, 7, ball)
      beam.material =
        mats.get(0xfffacd) ??
        new T.MeshStandardMaterial({
          transparent: true,
          opacity: 0.36,
          emissive: 0xffed85,
          depthWrite: false,
        })
      mats.set(0xfffacd, beam.material)
      beams.push(beam)
      light.material = light.material.clone()
      light.material.emissive.setHex(0x645531)
      part(g, gold, s * 0.48, 1.03, -1.86, 0.09, 0.04, 1)
    }
    const beacon = c.police ? new T.Mesh(box, ruby) : null
    if (beacon) {
      beacon.scale.set(1.3, 0.22, 0.4)
      beacon.position.set(0, 1.91, 0)
      g.add(beacon)
      part(g, 0x142643, 0, 0.8, 2.44, 1.1, 0.22, 0.05)
    }
    const driver = part(g, 0xffc39c, -0.43, 1.32, 0.18, 0.48, 0.5, 0.46, ball)
    const smog = Array.from({ length: 4 }, () => part(g, 0x4c5163, 0, 1, -1.6, 1, 1, 1, ball))
    return {
      g,
      dispose: () => paint.dispose(),
      sync: (night: boolean) => {
        const t = sim.time
        g.visible = distance(c, sim) < 130
        if (!g.visible) return
        const sedan = c.model === 1
        g.position.set(c.x, height(c.z), c.z)
        g.rotation.set(c.z > 150 ? -0.264 * cos(c.yaw) : 0, c.yaw, 0, 'YXZ')
        roof.position.y = sedan ? 1.74 : 1.57
        roof.scale.z = sedan ? 2.2 : 1.7
        cabin.scale.y = sedan ? 1.3 : 1
        hood.rotation.x = -0.001 * (100 - c.hp)
        spoiler.visible = !sedan
        paint.color.setHex(colors[c.paint]).multiplyScalar(0.48 + 0.0052 * c.hp)
        doors.forEach((door, i) => (door.rotation.y = (i ? 1 : -1) * c.door * 1.2))
        driver.visible = c.driver && c.door > 0
        wheels.forEach((w) => (w.scale.x = w.scale.z = c.model === 2 ? 1.05 : 0.91))
        beams.forEach((b) => (b.visible = night && c.hp > 0))
        if (beacon) {
          beacon.visible = c.driver && c.hp > 0
          beacon.material = sin(t * 13) > 0 ? ruby : lamps
        }
        smog.forEach((m, i) => {
          m.visible = c.hp < 42
          const a = (i * 0.25 + t * 0.8) % 1
          m.position.set(sin(9 * a) * 0.28, 1 + a * 2, -1.6 + a * 0.6)
          m.scale.setScalar((c.hp ? 0.6 : 1) * (0.45 + a))
        })
      },
    }
  }
  function person(n?: Actor) {
    const g = n ? new T.Group() : group(),
      hero = !n,
      knight = n?.role === 'knight' || n?.role === 'elite'
    const color = hero
      ? blue
      : knight
        ? n?.role === 'elite'
          ? 0x562181
          : 0xa32444
        : n?.role === 'fighter'
          ? 0xdf4321
          : [0x16a995, 0xe99022, 0x724184][n!.kind]
    const base = shadow(g, 0.99, 0.7)
    const torso = new T.Group()
    g.add(torso)
    const joint = (x: number, y: number) => {
      const pivot = new T.Group()
      pivot.position.set(x, y, 0)
      torso.add(pivot)
      return pivot
    }
    const legs: T.Group[] = [],
      arms: T.Group[] = []
    for (const s of [-1, 1]) {
      const leg = joint(s * 0.16, 0.86),
        arm = joint(s * 0.37, 1.41)
      part(leg, dark, 0, -0.4, 0, 0.23, 0.8, 0.26)
      part(leg, 0x14182a, 0, -0.79, -0.04, 0.25, 0.14, 0.36)
      part(arm, color, 0, -0.27, 0, 0.21, 0.57, 0.24)
      part(arm, hero ? gold : dark, 0, -0.52, 0, 0.23, 0.1, 0.26)
      part(arm, hero ? dark : 0xffc196, 0, -0.66, 0, 0.24, 0.24, 0.25)
      legs.push(leg)
      arms.push(arm)
    }
    part(torso, color, 0, 1.16, 0, 0.61, 0.66, 0.42)
    part(torso, dark, 0, 0.88, 0, 0.75, 0.32, 0.62, tube)
    part(torso, gold, 0, 1, 0, 0.68, 0.08, 0.48)
    part(torso, 0xffccac, 0, 1.72, 0, 0.63, 0.66, 0.6, ball)
    part(torso, hero ? 0xf1f6ff : knight ? 0xdadfee : dark, 0, 1.9, 0.055, 0.75, 0.59, 0.71, ball)
    for (const s of [-1, 1]) part(torso, dark, 0.13 * s, 1.72, -0.277, 0.05, 0.1, 0.045, ball)
    if (knight) {
      part(torso, gold, 0, 1.89, 0, 0.8, 0.09, 0.76, tube)
      part(torso, red, 0, 2.22, 0.12, 0.16, 0.49, 0.42, ball, -0.45)
    }
    const sword = hero ? part(arms[1], white, 0, -1.34, 0, 0.09, 1.25, 0.14) : null
    const wings = hero ? part(torso, 0x46e4ec, 0, 1.4, 0.22, 5, 0.12, 1, ball) : null
    if (hero) {
      part(torso, blue, 0, 1, 0.36, 0.72, 1.1, 0.09, box, -0.27)
      part(torso, gold, 0, 0.5, 0.51, 0.73, 0.052, 0.1, box, -0.27)
      for (const side of [-1, 1]) {
        part(torso, blue, 0.27 * side, 1.82, 0.31, 0.38, 0.16, 0.13, ball, 0, 0, side * 0.47)
        part(torso, gold, 0.25 * side, 1.77, 0.37, 0.11, 0.11, 0.11, ball)
      }
      for (let i = -2; i <= 2; i++)
        part(torso, 0xd7e4ff, i * 0.13, 1.52, 0.31, 0.22, 1.12 - abs(i) * 0.12, 0.24, ball, -0.28)
      part(torso, gold, 0, 1.23, 0.51, 0.19, 0.19, 0.06, box, 0, 0, 0.78)
    }
    const hp = n ? part(g, 0xff4050, 0, 2.55, 0, 1, 0.09, 0.09) : null
    const alert = n ? part(g, gold, 0, 2.9, 0, 0.13, 0.42, 0.13) : null
    return {
      g,
      sync: () => {
        const a = n ?? sim
        g.visible = n ? distance(n, sim) < (mobile ? 65 : 95) : !sim.ride
        if (!g.visible) return
        g.position.set(a.x, a.y, a.z)
        g.rotation.y = n ? n.yaw : sim.facing
        base.position.y = height(a.z) - a.y + 0.065
        const prone = n && (n.down > 0 || !n.hp),
          phase = sin(sim.time * 13) * min(0.65, (n ? n.run : sim.moving) * 0.13)
        torso.rotation.x = prone
          ? -PI / 2
          : n
            ? n.hit > 0
              ? -0.36
              : 0
            : sim.dodge > 0
              ? sim.dodge * 20
              : 0
        torso.position.y = prone ? 0.33 : !n && sim.dodge > 0 ? 0.72 : 0
        arms[0].rotation.x = legs[1].rotation.x = phase
        arms[1].rotation.x = legs[0].rotation.x = -phase
        if (n && hp && alert) {
          hp.visible = n.hp < n.maxHp && n.hp > 0
          hp.scale.x = n.hp / n.maxHp
          hp.rotation.y = sim.yaw - g.rotation.y
          alert.visible = !prone && (n.state === 'call' || n.state === 'fight')
          if (n.swing > 0) arms[0].rotation.x = 1.47
          if (n.state === 'call') arms[1].rotation.x = 2.6
          if (n.state === 'flee') arms[0].rotation.x = 2.9
        } else if (sword && wings) {
          wings.visible = sim.glide
          sword.visible = sim.sword
          if (sim.sword) arms[1].rotation.x = 0.96
          if (sim.glide) arms[0].rotation.x = arms[1].rotation.x = 1.5
          if (sim.grab) arms[1].rotation.x = arms[0].rotation.x = 1.65
          if (sim.attack > 0) {
            const power = sin(PI * min(1, sim.attack / (sim.move === 'power' ? 0.48 : 0.3)))
            if (sim.move === 'kick') legs[1].rotation.x = power * 1.86
            else
              arms[sim.move === 'left' ? 0 : 1].rotation.x =
                (sim.sword ? 0.7 : 0) + power * (sim.move === 'power' ? 2.18 : 1.65)
          }
        }
      },
    }
  }
  // Batch the articulated NPC parts by shape to avoid one draw call per limb.
  const crowds = new Map<T.BufferGeometry, T.InstancedMesh>()
  const crowdMaterial = new T.MeshStandardMaterial({ flatShading: true })
  function submit(piece: T.Object3D) {
    if (!(piece instanceof T.Mesh)) return
    let batch = crowds.get(piece.geometry)
    if (!batch) {
      batch = new T.InstancedMesh(piece.geometry, crowdMaterial, 1600)
      batch.frustumCulled = false
      batch.count = 0
      batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
      crowds.set(piece.geometry, batch)
      scene.add(batch)
    }
    if (batch.count >= batch.instanceMatrix.count) return
    batch.setMatrixAt(batch.count, piece.matrixWorld)
    batch.setColorAt(batch.count++, piece.material.color)
  }
  const hero = person(),
    actors = new Map<Actor, ReturnType<typeof person>>(),
    cars = new Map<Car, ReturnType<typeof automobile>>()
  const ring = part(scene, 0x52faff, 0, 0, 0, 1, 1, 1, new T.TorusGeometry(1, 0.025, 6, 48), PI / 2)
  const goal = part(scene, gold, 0, 0.15, 0, 7, 7, 1, new T.TorusGeometry(1, 0.05, 6, 48), PI / 2)
  goal.material = goal.material.clone()
  goal.material.emissive.setHex(0x774200)
  const checkpoint = group()
  for (const s of [-1, 1]) {
    part(checkpoint, gold, 6.3 * s, 2.6, 0, 0.24, 5.2, 0.24)
    part(checkpoint, blue, 5.45 * s, 4.15, 0, 1.55, 1.8, 0.1)
    part(checkpoint, white, 5.45 * s, 4.15, 0, 0.72, 0.72, 0.15, box, 0, 0, PI / 4)
  }
  const barrier = group()
  for (let i = -4; i <= 4; i++) {
    part(barrier, i % 2 ? red : white, i, 0.84, 0, 1, 0.74, 0.6)
    if (i % 3 === 0) part(barrier, dark, i, 0.46, 0, 0.24, 0.9, 0.85)
  }
  const hit = group()
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4
    part(hit, gold, sin(a) * 0.48, cos(a) * 0.48, 0, 0.085, 0.5, 0.07, box, 0, 0, -a)
  }
  const sunColor = new T.Color(0xffeed2),
    dusk = new T.Color(0xff9368),
    daySky = new T.Color(0x76ccff),
    nightSky = new T.Color(0x14224d)
  let oldX = Infinity,
    oldZ = Infinity
  function draw() {
    const t = sim.time,
      day = cos((t * PI) / 600),
      light = max(0, min(1, day * 2 + 0.5))
    sun.intensity = 0.23 + light * 2
    sky.intensity = 0.69 + light * 1.17
    sun.color.copy(sunColor).lerp(dusk, 1 - abs(day))
    ;(scene.background as T.Color)
      .copy(nightSky)
      .lerp(daySky, light)
      .lerp(dusk, max(0, 1 - abs(day) * 5) * 0.42)
    scene.fog!.color.copy(scene.background as T.Color)
    for (const m of lanterns)
      m.emissive.setRGB((1 - light) * 0.7, (1 - light) * 0.47, (1 - light) * 0.12)
    if (hypot(sim.x - oldX, sim.z - oldZ) > 12) {
      oldX = sim.x
      oldZ = sim.z
      for (const ch of chunksToCull) ch.mesh.visible = distance(ch, sim) < (mobile ? 185 : 240)
    }
    for (const [n, v] of actors)
      if (!sim.people.includes(n)) {
        scene.remove(v.g)
        actors.delete(n)
      }
    for (const [c, v] of cars)
      if (!sim.cars.includes(c)) {
        scene.remove(v.g)
        v.dispose()
        cars.delete(c)
      }
    for (const batch of crowds.values()) batch.count = 0
    for (const n of sim.people) {
      if (!actors.has(n)) actors.set(n, person(n))
      const actor = actors.get(n)!
      actor.sync()
      if (actor.g.visible) {
        actor.g.updateMatrixWorld()
        actor.g.traverseVisible(submit)
      }
    }
    for (const batch of crowds.values()) {
      batch.instanceMatrix.needsUpdate = true
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true
    }
    for (const c of sim.cars) {
      if (!cars.has(c)) cars.set(c, automobile(c))
      cars.get(c)!.sync(light < 0.45)
    }
    hero.sync()
    if (sim.roadblock) barrier.position.set(sim.roadblock.x, height(sim.roadblock.z), sim.roadblock.z)
    barrier.visible = !!sim.roadblock
    for (const signal of signals) {
      const active = distance(signal.red.position, sim) < 85
      signal.red.visible = active && (t + signal.offset) % 10 < 3.5
      signal.green.visible = active && !signal.red.visible
    }
    const dest = sim.target
    checkpoint.visible = sim.mode === 'race'
    if (checkpoint.visible && dest) {
      const prev = route[(sim.checkpoint + 9) % 10]
      checkpoint.position.set(dest.x, 0.1, dest.z)
      checkpoint.rotation.y = Math.atan2(dest.x - prev.x, dest.z - prev.z)
    }
    goal.visible = !!dest && (sim.mode === 'race' || dest === port)
    if (dest) goal.position.set(dest.x, height(dest.z) + 0.15, dest.z)
    ring.visible = sim.cool > 3.3
    ring.scale.setScalar(max(0.01, (4 - sim.cool) * 14))
    ring.position.set(sim.x, sim.y, sim.z)
    hit.visible = sim.impact > 0 && distance(sim.hitAt, sim) < 10 && !sim.ride
    hit.position.set(sim.hitAt.x, sim.hitLevel, sim.hitAt.z)
    hit.rotation.y = sim.yaw
    hit.scale.setScalar(max(0.01, 1.5 - sim.impact * 6))
    const reach = sim.ride ? 9.2 : sim.mode === 'fight' ? 6.8 : 5.55
    // Safe fallback at the player's head: if even the first boom step is
    // blocked, the camera must not keep last frame's (or the origin) spot.
    cam.position.set(sim.x, sim.y + 1.55, sim.z)
    for (let d = 0.25; d <= reach; d += 0.25) {
      const x = sim.x + sin(sim.yaw) * d,
        z = sim.z + cos(sim.yaw) * d,
        y =
          sim.y +
          1.55 +
          d * Math.tan(sim.ride ? 0.33 : sim.mode === 'fight' ? Math.max(0.49, ui.pitch) : ui.pitch)
      if (abs(x) < 254 && abs(z) < 254 && !sim.clear(x, z, y, 0.2)) break
      cam.position.set(x, y, z)
    }
    if (!reducedMotion) cam.position.x += sin(t * 160) * max(0, sim.impact, sim.flash) * 0.8
    cam.lookAt(sim.x, sim.y + 1.24, sim.z)
    cam.updateMatrixWorld()
    const target =
      dest ??
      (sim.mode === 'free' && !sim.ride && !sim.red.stolen && distance(sim.red, sim) < 25
        ? sim.red
        : null)
    ui.draw(
      target,
      target ? new T.Vector3(target.x, height(target.z) + 2.8, target.z).project(cam) : null,
    )
    renderer.render(scene, cam)
  }
  let motor: OscillatorNode | undefined, volume: GainNode | undefined
  function engine() {
    if (!ac) return
    if (!motor) {
      motor = ac.createOscillator()
      volume = ac.createGain()
      motor.type = 'triangle'
      volume.gain.value = 0
      motor.connect(volume).connect(ac.destination)
      motor.start()
    }
    const speed = abs(sim.ride?.speed ?? 0)
    motor.frequency.setTargetAtTime(42 + speed * 2.7, ac.currentTime, 0.07)
    volume!.gain.setTargetAtTime(sound && sim.ride?.hp && !ui.paused() ? 0.043 : 0, ac.currentTime, 0.06)
  }
  let last = performance.now(),
    sample = last,
    frames = 0,
    siren = 0,
    skidSound = 0
  function frame(now: number) {
    requestAnimationFrame(frame)
    let dt = min(0.15, (now - last) / 1000)
    last = now
    engine()
    if (ui.paused()) {
      frames = 0
      sample = now
      return
    }
    if (++frames >= 60 && mobile) {
      const fps = (frames * 1000) / (now - sample)
      const next = fps < 29 ? max(0.65, quality - 0.12) : fps > 53 ? min(1, quality + 0.06) : quality
      if (quality !== next) {
        quality = next
        resize()
      }
      frames = 0
      sample = now
    }
    const control = ui.input(dt)
    while (dt > 0) {
      const d = min(dt, 1 / 60)
      sim.step(d, control)
      dt -= d
    }
    if (sim.skid && sim.time > skidSound) {
      skidSound = sim.time + 0.25
      tone(630 + sin(sim.time * 4) * 45, 0.135)
    }
    if (sim.heat >= 2 && sim.time > siren) {
      siren = sim.time + 1.7
      tone(sim.detected ? 440 : 330, 0.22)
    }
    draw()
  }
  requestAnimationFrame(frame)
}

import { initStation } from './station-ui'
if (location.hash !== '#classic') {
  $('home').hidden = true
  initStation(tone)
}
