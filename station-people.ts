import * as T from 'three'
import { type Person, type Station, worldPoint } from './station'
const { sin, cos, PI } = Math
const cube = new T.BoxGeometry(),
  oval = new T.SphereGeometry(0.5, 14, 10),
  tube = new T.CylinderGeometry(0.5, 0.5, 1, 12),
  skirt = new T.CylinderGeometry(0.34, 0.5, 1, 16)
const taper = new T.ConeGeometry(0.5, 1, 8)
const ink = 0x141b32,
  navy = 0x253354,
  skin = 0xffc19d,
  white = 0xfff6e6,
  gold = 0xffc465,
  tie = 0x9c1e42
const group = (parent: T.Object3D, x = 0, y = 0, z = 0) => {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
type Role = Person['role'] | 'girl' | 'boy'
function figure(role: Role, i: number) {
  const root = new T.Group(),
    hips = group(root, 0, 0.85),
    chest = group(hips),
    head = group(chest, 0, 0.5)
  const girl = role === 'girl',
    student = girl || role === 'boy',
    staff = role === 'staff',
    police = role === 'police',
    official = staff || police
  const female = girl || (!student && !official && i % 2 === 1)
  const hair = girl
    ? 0x743a2d
    : student || official
      ? 0x18223b
      : [0x332227, 0x532b20, 0x202638, 0x824227, 0x34252b][i % 5]
  const coat = student
    ? navy
    : staff
      ? 0x3f455b
      : police
        ? 0x305591
        : [
            0x316979, 0xa25452, 0x677155, 0xe5bf8d, 0x715a82, 0x475678, 0x457069, 0x9f6b50, 0xa78971,
            0x3d6585, 0x525670, 0xae606b,
          ][i % 12]
  const bag = girl ? 0x8c4431 : 0x262b3e
  const pieces: { p: T.Mesh; c: T.Color }[] = []
  function add(
    parent: T.Group,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    shape: T.BufferGeometry = oval,
    rz = 0,
    rx = 0,
  ) {
    const p = new T.Mesh(shape, placeholder)
    p.scale.set(w, h, d)
    p.position.set(x, y, z)
    p.rotation.set(rx, 0, rz)
    parent.add(p)
    pieces.push({ p, c: new T.Color(color) })
    return p
  }
  // Head, layered fringe and painted highlights.
  add(chest, skin, 0, 0.48, 0, 0.132, 0.19, 0.13, tube)
  add(head, skin, 0, 0.135, -0.029, 0.352, 0.395, 0.335)
  add(head, hair, 0, 0.215, 0.018, 0.392, 0.365, 0.374)
  add(head, hair, 0, 0.13, 0.071, 0.371, 0.34, 0.292)
  if (female) {
    add(head, hair, 0, 0.08, 0.119, 0.412, 0.438, 0.258)
    for (let k = -3; k <= 3; k++) {
      add(
        head,
        girl && k % 2 ? 0x66322c : hair,
        k * 0.054,
        0.045,
        0.204 - 0.008 * k * k,
        0.093,
        0.34,
        0.082,
        oval,
        k * 0.073,
        -0.12,
      )
      if (girl)
        add(
          head,
          0x995039,
          k * 0.05,
          0.183 - Math.abs(k) * 0.012,
          0.225 - 0.006 * k * k,
          0.046,
          0.023,
          0.023,
          oval,
          -k * 0.16,
        )
    }
  }
  const eyes: T.Mesh[] = []
  for (const side of [-1, 1]) {
    add(head, skin, side * 0.171, 0.107, -0.019, 0.058, 0.1, 0.04)
    add(head, white, side * 0.071, 0.117, -0.182, 0.077, 0.079, 0.022)
    eyes.push(add(head, ink, side * 0.069, 0.114, -0.195, 0.052, 0.078, 0.014))
    eyes.push(add(head, girl ? 0xad5a24 : 0x407998, side * 0.069, 0.103, -0.202, 0.037, 0.038, 0.009))
    eyes.push(add(head, white, side * 0.069 - 0.011, 0.13, -0.207, 0.014, 0.016, 0.008))
    add(head, ink, side * 0.071, 0.154, -0.189, 0.083, 0.012, 0.019, cube, side * 0.1)
    add(head, hair, side * 0.075, 0.189, -0.177, 0.083, 0.011, 0.024, oval, side * 0.13)
    add(head, hair, side * 0.165, 0.123, -0.065, 0.08, female ? 0.41 : 0.23, 0.144, oval, side * 0.08)
    if (student) {
      add(chest, white, side * 0.057, 0.407, -0.111, 0.115, 0.15, 0.04, cube, side * 0.46)
      add(chest, 0x344876, side * 0.13, 0.339, -0.14, 0.087, 0.221, 0.034, cube, -side * 0.32)
      add(chest, bag, side * 0.156, 0.26, 0.001, 0.046, 0.414, 0.312, cube, side * 0.07)
    }
  }
  add(head, 0xb15b55, 0, 0.032, -0.172, 0.063, 0.01, 0.012)
  for (let k = -3; k <= 3; k++) {
    const a = k / 3
    add(
      head,
      hair,
      a * 0.141,
      0.264 + 0.027 * Math.abs(a),
      -0.145 + Math.abs(a) * 0.054,
      0.096,
      0.192 - 0.036 * Math.abs(a),
      0.1,
      taper,
      a * 0.23 + PI + 0.2,
      0.16,
    )
    if (!female) add(head, hair, a * 0.139, 0.354, 0.024, 0.136, 0.157, 0.184, taper, -a * 0.95 - 0.33)
  }
  if (girl) {
    for (const y of [0.215, 0.247]) add(head, gold, -0.145, y, -0.138, 0.088, 0.011, 0.018, cube, 0.23)
  }
  if (official) {
    add(head, ink, 0, 0.34, 0, 0.452, 0.14, 0.415, tube)
    add(head, staff ? tie : gold, 0, 0.308, 0, 0.457, 0.032, 0.424, tube)
    add(head, ink, 0, 0.283, -0.133, 0.389, 0.04, 0.31, oval)
    add(head, gold, 0, 0.352, -0.213, 0.072, 0.071, 0.012, tube, 0, PI / 2)
  }
  // School uniform, straps and satchel.
  add(chest, coat, 0, 0.227, 0, 0.448, 0.49, 0.291, skirt, PI)
  add(chest, coat, 0, 0.397, 0, 0.485, 0.132, 0.294)
  add(chest, coat, 0, 0.025, 0, 0.406, 0.14, 0.263, skirt)
  if (student || official) {
    add(chest, tie, 0, 0.355, -0.163, 0.058, 0.15, 0.025, cube)
    add(chest, white, -0.127, 0.312, -0.135, 0.069, 0.041, 0.032, cube)
    for (let j = 0; j < 3; j++) add(chest, gold, 0, 0.217 - j * 0.082, -0.145, 0.024, 0.024, 0.02)
  }
  if (girl) {
    for (const s of [-1, 1])
      add(chest, tie, s * 0.058, 0.388, -0.186, 0.142, 0.086, 0.048, oval, s * 0.34)
  }
  if (student || (!official && i % 3 === 0)) {
    const pack = group(chest, girl ? 0 : 0.053, 0.24, 0.195)
    add(pack, bag, 0, 0, 0, 0.338, 0.38, 0.155, cube)
    add(pack, bag, 0, 0.19, 0, 0.156, 0.073, 0.055, tube)
    add(pack, 0x422736, 0, -0.15, 0.081, 0.321, 0.014, 0.013, cube)
    add(pack, gold, 0, 0.075, 0.102, 0.048, 0.031, 0.015, cube)
    for (const s of [-1, 1]) add(pack, bag, s * 0.179, -0.092, 0.012, 0.051, 0.142, 0.127, cube)
    add(pack, girl ? 0x9f5439 : 0x38435a, 0, 0.086, 0.079, 0.342, 0.175, 0.037, cube)
    for (const s of [-1, 1]) {
      add(pack, 0x422736, s * 0.104, -0.029, 0.091, 0.035, 0.129, 0.029, cube)
      add(pack, gold, s * 0.104, -0.018, 0.112, 0.04, 0.032, 0.014, cube)
    }
  }
  if (girl) {
    add(hips, 0x333856, 0, -0.172, 0, 0.564, 0.456, 0.415, skirt)
    for (let j = 0; j < 16; j++) {
      const a = (j * PI) / 8
      const pleat = add(
        hips,
        j % 2 ? 0x424561 : 0x373c5b,
        sin(a) * 0.237,
        -0.174,
        cos(a) * 0.171,
        0.093,
        0.449,
        0.031,
        cube,
      )
      pleat.rotation.set(0.139, a, 0, 'YXZ')
    }
    add(hips, 0x252d49, 0, -0.389, 0, 0.566, 0.037, 0.422, tube)
  }
  const arms: T.Group[] = [],
    forearms: T.Group[] = [],
    legs: T.Group[] = [],
    knees: T.Group[] = []
  for (const s of [-1, 1]) {
    const leg = group(hips, s * 0.102, 0, 0),
      knee = group(leg, 0, -0.39)
    legs.push(leg)
    knees.push(knee)
    add(leg, girl ? ink : 0x323446, 0, -0.195, 0, 0.162, 0.427, 0.176, tube)
    add(knee, ink, 0, -0.021, 0, 0.154, 0.138, 0.163)
    add(knee, ink, 0, -0.195, 0, girl ? 0.105 : 0.143, 0.4, 0.142, tube)
    add(knee, 0x241d2b, 0, -0.396, -0.039, 0.164, 0.125, 0.283)
    add(knee, 0x161b27, 0, -0.439, -0.039, 0.157, 0.036, 0.25, cube)
    const arm = group(chest, s * 0.226, 0.403, 0),
      forearm = group(arm, 0, -0.269, 0)
    arms.push(arm)
    forearms.push(forearm)
    add(arm, coat, 0, -0.12, 0, 0.152, 0.357, 0.165)
    add(forearm, coat, 0, -0.103, 0, 0.12, 0.276, 0.136, tube)
    add(forearm, white, 0, -0.238, 0, 0.118, 0.044, 0.126, tube)
    add(forearm, skin, 0, -0.306, -0.012, 0.092, 0.132, 0.103)
  }
  const phone = group(chest, 0, 0.236, -0.363)
  add(phone, ink, 0, 0, 0, 0.12, 0.214, 0.022, cube)
  add(phone, 0x7cdcff, 0, 0, 0.015, 0.105, 0.186, 0.01, cube)
  phone.rotation.x = -0.34
  const scale = student ? (girl ? 0.958 : 1.012) : official ? 1 : 0.925 + (i % 4) * 0.033
  root.scale.setScalar(scale)
  return {
    root,
    pieces,
    pose(n: Person | Station, t: number) {
      const player = 'player' in n,
        p = player ? n.player : n
      const sitting = role === 'seat',
        lean = role === 'lean'
      const look = !player && n.phone,
        reading = look && !(staff || police)
      const hit = !player && n.hit > 0,
        punch = player && n.punch > 0
      const phase = sin(t * (player ? 10 : 6.8) + i) * Math.min(1, p.walk)
      const location = worldPoint(p)
      root.position.set(location.x, location.y, location.z)
      root.rotation.y = p.yaw
      hips.position.y = sitting ? 0.565 : 0.85 + Math.abs(phase) * 0.042
      for (let k = 0; k < 2; k++) {
        const dir = k ? 1 : -1
        const climb = p.stair && !p.stair.moving ? Math.max(0, phase * dir) * 0.38 : 0
        legs[k].rotation.x = sitting ? 1.55 : lean ? 0.21 + dir * 0.09 : phase * dir * 0.56 + climb
        knees[k].rotation.x = sitting
          ? -1.6
          : lean
            ? -0.07
            : -Math.max(0, phase * dir) * 0.68 - climb * 1.25
        arms[k].rotation.order = 'YXZ'
        arms[k].rotation.y = reading ? dir * 0.425 : 0
        arms[k].rotation.z = reading ? 0 : dir * 0.13
        arms[k].rotation.x = reading ? 0.295 : -phase * dir * 0.42
        forearms[k].rotation.x = reading ? 1.55 : 0.16 + Math.abs(phase) * 0.2
      }
      phone.visible = look
      if (staff && look) {
        arms[1].rotation.x = 1.22
        forearms[1].rotation.x = 2.44
        phone.position.set(0.203, 0.618, -0.064)
        phone.rotation.set(-0.25, PI / 2, 0)
      }
      if (punch) {
        arms[1].rotation.x = 1.42
        forearms[1].rotation.x = 0.28
        chest.rotation.y = -0.52 * sin(n.punch * 8)
      } else chest.rotation.y = phase * 0.09
      chest.rotation.x = hit ? -0.37 : lean ? 0.205 : sitting ? -0.115 : 0
      head.rotation.x = reading ? -0.36 : sin(t * 1.35 + i) * 0.036
      head.rotation.y = reading ? -0.1 : sin(t * 0.77 + i) * 0.108
      for (const eye of eyes) eye.visible = (t + 0.57 * i) % 4 > 0.1
      root.updateMatrixWorld()
    },
  }
}
const placeholder = new T.MeshBasicMaterial()
export function crowd(scene: T.Scene, sim: Station, hero: 'boy' | 'girl', shadow: () => T.Mesh) {
  const figures = [
    figure(hero, 0),
    ...sim.passengers.map((a, i) => figure(a.role, i)),
    figure('staff', 13),
    figure('police', 14),
  ]
  const shades = figures.map(() => {
    const m = shadow()
    scene.add(m)
    return m
  })
  const instances = new Map<T.BufferGeometry, T.InstancedMesh>()
  const gradient = new T.DataTexture(
    new Uint8Array([76, 76, 76, 255, 139, 139, 139, 255, 227, 227, 227, 255, 255, 255, 255, 255]),
    4,
    1,
  )
  gradient.needsUpdate = true
  const material = new T.MeshToonMaterial({ gradientMap: gradient })
  const frustum = new T.Frustum(),
    projection = new T.Matrix4()
  const bounds = new T.Sphere(new T.Vector3(), 1.24)
  return (time: number, showPlayer: boolean, camera: T.PerspectiveCamera) => {
    // Off-screen actors still run their simulation. Only animate and upload visible rigs.
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    for (const b of instances.values()) b.count = 0
    const cast = [sim, ...sim.passengers, sim.staff, sim.officer]
    figures.forEach((f, i) => {
      const n = cast[i]
      shades[i].visible = false
      if (!n || (i === 0 && !showPlayer)) return
      const center = 'player' in n ? n.player : n
      const loc = worldPoint(center)
      if (Math.abs(loc.y - camera.position.y) > 5.1 && !center.stair) return
      bounds.center.set(loc.x, loc.y + 0.92, loc.z)
      if (!frustum.intersectsSphere(bounds)) return
      shades[i].visible = true
      f.pose(n, time)
      shades[i].position.set(loc.x, loc.y + (center.stair ? 0.094 : 0.035), loc.z)
      for (const { p, c } of f.pieces) {
        if (!p.visible || !p.parent!.visible) continue
        let batch = instances.get(p.geometry)
        if (!batch) {
          batch = new T.InstancedMesh(p.geometry, material, figures.length * 70)
          batch.count = 0
          batch.frustumCulled = false
          batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
          instances.set(p.geometry, batch)
          scene.add(batch)
        }
        batch.setMatrixAt(batch.count, p.matrixWorld)
        batch.setColorAt(batch.count++, c)
      }
    })
    for (const b of instances.values()) {
      if (!b.count) continue
      for (const attribute of [b.instanceMatrix, b.instanceColor]) {
        if (!attribute) continue
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, b.count * attribute.itemSize)
        attribute.needsUpdate = true
      }
    }
  }
}
