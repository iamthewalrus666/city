import * as T from 'three'
import * as shape from './station-shapes.ts'
import { celPaint } from './station-light.ts'
import {
  type Person,
  type Station,
  worldPoint,
  kickDuration,
  kickContact,
  drop,
  progress,
  run,
} from './station.ts'
import { bend, foot, plant, thighLength, shinLength } from './station-motion.ts'
const { sin, cos, PI } = Math
const cube = new T.BoxGeometry(),
  oval = new T.SphereGeometry(0.5, 14, 10),
  smallOval = new T.SphereGeometry(0.5, 8, 5),
  tube = new T.CylinderGeometry(0.5, 0.5, 1, 12)
const ink = 0x141b32,
  navy = 0x253354,
  skin = 0xffd4b5,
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
export function figure(role: Role, i: number) {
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
    ? 0x893541
    : student || official
      ? 0x1b3152
      : [0x332227, 0x532b20, 0x202638, 0x824227, 0x34252b][i % 5]
  const coat = student
    ? navy
    : staff
      ? 0x3f455b
      : police
        ? 0x305591
        : [
            0x316979, 0xa25452, 0x677155, 0xe5bf8d, 0x715a82, 0x475678, 0x457069, 0x9f6b50,
            0xa78971, 0x3d6585, 0x525670, 0xae606b,
          ][i % 12]
  const bag = girl ? 0x8c4431 : 0x262b3e
  const pieces: { p: T.Mesh; c: T.Color; highlight?: T.Color }[] = []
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
    highlight?: T.Color,
  ) {
    const compact = shape === oval && (student ? Math.max(w, h, d) < 0.048 : w < 0.34)
    const p = new T.Mesh(compact ? smallOval : shape, placeholder)
    p.scale.set(w, h, d)
    p.position.set(x, y, z)
    p.rotation.set(rx, 0, rz)
    parent.add(p)
    pieces.push({ p, c: new T.Color(color), highlight })
    return p
  }
  const skinTone = official ? 0xf9ba91 : skin
  add(chest, skinTone, 0, 0.458, 0, 0.119, 0.176, 0.124, tube)
  add(head, skinTone, 0, 0, 0, 1, 1, 1, shape.face)
  const amber = girl ? 0xb94b24 : student ? 0x245b88 : 0x6d4943
  const gleam = girl ? 0xffc15e : student ? 0x5de7f3 : 0xe9a677
  const high = new T.Color(girl ? 0xf18b70 : student ? 0x679ac8 : 0xa97052)
  const low = girl ? 0x582039 : student ? 0x121832 : hair
  const eyes: T.Group[] = []
  const hairRig = group(head, 0, 0.221, 0.1)
  const ribbonRig = group(head, 0.149, 0.178, 0.124)
  const locks: T.Mesh[] = []
  // A flattened lower face, swept bangs and iris/eyelash layers.
  for (const s of [-1, 1]) {
    add(head, skinTone, 0.164 * s, 0.095, -0.012, 0.055, 0.087, 0.045)
    const cheek = add(head, 0xf1a08d, s * 0.098, 0.059, -0.169, 0.045, 0.011, 0.006, oval)
    cheek.rotation.y = -s * 0.43
    const eye = group(head, s * 0.071, 0.11, -0.185)
    eye.rotation.y = -s * 0.25
    eye.scale.z = 0.43
    eyes.push(eye)
    add(eye, white, 0, 0, 0, 0.083, 0.067, 0.019)
    add(eye, 0x27162d, -s * 0.003, 0, -0.009, 0.055, 0.069, 0.01)
    add(eye, amber, -s * 0.003, -0.005, -0.014, 0.049, 0.056, 0.009)
    add(eye, gleam, -s * 0.002, -0.018, -0.018, 0.04, 0.025, 0.006)
    add(eye, 0x201329, -s * 0.003, 0.004, -0.02, 0.025, 0.043, 0.007)
    add(eye, 0xfff8e2, -0.008, 0.012, -0.025, 0.016, 0.017, 0.008)
    add(eye, white, 0.011, -0.014, -0.023, 0.008, 0.008, 0.006)
    add(eye, 0x38182c, 0.002 * s, 0.029, -0.022, 0.09, 0.014, 0.018, oval, s * 0.09)
    add(eye, low, 0.042 * s, 0.033, -0.014, 0.023, 0.009, 0.012, oval, s * 0.46)
    const brow = add(head, low, s * 0.076, 0.17, -0.18, 0.074, 0.009, 0.008, oval, s * 0.06)
    brow.rotation.y = -s * 0.23
    if (girl) add(head, gold, s * 0.169, 0.054, -0.049, 0.016, 0.044, 0.014, oval)
  }
  add(head, 0xdc897c, 0, 0.058, -0.187, 0.009, 0.01, 0.009)
  const mouth = add(head, 0xa84555, 0, 0.015, -0.182, 0.048, 0.007, 0.011)
  add(head, hair, 0, 0.245, 0.018, 0.392, 0.315, 0.376)
  add(head, low, 0, 0.133, 0.081, 0.362, 0.301, 0.258)
  for (let j = -4; j <= 4; j++) {
    const a = j * 0.214
    const y = 0.257 + 0.013 * cos(j * 2.1)
    const width = 0.089 + cos(j) * 0.014
    // A diagonal part and overlapping tapered locks following the forehead.
    add(
      head,
      j % 3 === 0 ? low : hair,
      0.174 * sin(a),
      y,
      -0.172 * cos(a),
      width,
      0.222 + 0.044 * sin(j * 2.6),
      0.081,
      shape.fringe,
      0.26 + 0.38 * a,
      -0.28,
      student ? high : undefined,
    )
  }
  for (const s of [-1, 1]) {
    add(
      head,
      hair,
      s * 0.163,
      0.129,
      -0.071,
      0.094,
      female ? 0.416 : 0.225,
      0.127,
      shape.fringe,
      0.09 * s,
      -0.08,
      student ? high : undefined,
    )
    add(head, hair, s * 0.173, 0.225, 0.041, 0.091, 0.275, 0.211, shape.lock, 0.12 * s, 0.14)
    if (girl && s < 0) {
      for (const y of [0.194, 0.222])
        add(head, gold, -0.156, y, -0.135, 0.087, 0.011, 0.017, cube, 0.44)
    }
  }
  if (female) {
    for (let j = -4; j <= 4; j++) {
      const a = j / 4,
        h = (girl ? 0.46 : 0.35) + 0.06 * cos(j * 4.2)
      const item = add(
        hairRig,
        j % 3 === 0 ? low : hair,
        0.155 * a,
        -0.088 + 0.039 * a * a,
        0.071 - 0.094 * a * a,
        0.122,
        h,
        0.159,
        shape.lock,
        a * 0.23,
        -0.13,
        high,
      )
      locks.push(item)
    }
  } else if (!official) {
    for (let j = -4; j <= 4; j++) {
      const a = j / 4
      add(
        head,
        hair,
        0.134 * a,
        0.306 - 0.02 * a * a,
        0.062,
        0.131,
        0.219,
        0.205,
        shape.lock,
        PI - 0.84 * a + 0.2,
        -0.38,
      )
      add(
        head,
        j % 2 ? hair : low,
        0.14 * a,
        0.142,
        0.163 - 0.07 * a * a,
        0.122,
        0.252,
        0.107,
        shape.lock,
        0.18 * a,
        -0.06,
        student ? high : undefined,
      )
    }
  }
  if (student) {
    add(head, hair, 0.014, 0.386, 0.021, 0.046, 0.114, 0.059, shape.lock, PI - 0.68)
    for (const s of [-1, 1]) {
      add(chest, white, s * 0.059, 0.399, -0.116, 0.119, 0.138, 0.024, cube, s * 0.5)
      add(chest, 0x394d81, s * 0.105, 0.324, -0.122, 0.076, 0.225, 0.024, cube, -s * 0.32)
      add(chest, gold, s * 0.078, 0.306, -0.138, 0.008, 0.195, 0.008, cube, -s * 0.32)
      add(chest, bag, s * 0.156, 0.262, 0.012, 0.041, 0.379, 0.307, cube, 0.066 * s)
    }
  }
  if (girl) {
    // Asymmetric tied hair with spring motion and a small flower brooch.
    for (let j = -1; j <= 1; j++)
      add(
        ribbonRig,
        j === 0 ? hair : low,
        0.057 * j + 0.043,
        -0.184,
        0.068,
        0.102,
        0.49 + 0.036 * j,
        0.163,
        shape.lock,
        0.13 * j + 0.19,
        -0.11,
      )
    for (const s of [-1, 1]) {
      add(
        ribbonRig,
        0x98214a,
        0.05 * s,
        -0.042,
        0.166,
        0.049,
        0.297,
        0.032,
        shape.lock,
        s * 0.28,
        -0.24,
      )
      add(ribbonRig, 0xe55360, 0.055 * s, 0.026, 0.113, 0.145, 0.085, 0.076, oval, s * 0.56)
    }
    add(ribbonRig, gold, 0, 0.01, 0.166, 0.053, 0.059, 0.034)
    add(ribbonRig, 0x1cbbbc, 0, 0.01, 0.186, 0.029, 0.034, 0.014)
    for (let j = 0; j < 5; j++) {
      const a = j * PI * 0.4
      add(head, 0xffdf95, 0.183, 0.212 + 0.032 * sin(a), -0.065 + 0.03 * cos(a), 0.038, 0.05, 0.039)
    }
  }
  if (official) {
    add(head, ink, 0, 0.34, 0, 0.452, 0.14, 0.415, tube)
    add(head, staff ? tie : gold, 0, 0.308, 0, 0.457, 0.032, 0.424, tube)
    add(head, ink, 0, 0.283, -0.133, 0.389, 0.04, 0.31, oval)
    add(head, gold, 0, 0.352, -0.213, 0.072, 0.071, 0.012, tube, 0, PI / 2)
  }
  add(chest, coat, 0, 0, 0, 1, 1, 1, shape.blazer)
  add(chest, student ? 0x152044 : coat, 0, -0.032, 0, 0.399, 0.062, 0.305, tube)
  if (student) add(chest, gold, 0, -0.053, 0, 0.403, 0.009, 0.313, tube)
  if (student || official) {
    add(chest, tie, 0, 0.337, -0.15, 0.059, 0.16, 0.024, shape.lock)
    add(chest, gold, -0.123, 0.298, -0.123, 0.046, 0.051, 0.022, oval)
    for (let k = 0; k < 3; k++) add(chest, gold, 0, 0.208 - 0.086 * k, -0.133, 0.021, 0.021, 0.021)
  }
  if (girl) {
    for (const s of [-1, 1]) {
      add(chest, 0xc52c4f, s * 0.049, 0.387, -0.171, 0.142, 0.081, 0.055, oval, s * 0.38)
      add(chest, tie, s * 0.04, 0.315, -0.161, 0.059, 0.157, 0.028, shape.lock, s * 0.43)
    }
    add(chest, gold, 0, 0.383, -0.2, 0.056, 0.055, 0.027)
    add(chest, 0x2ccacc, 0, 0.383, -0.215, 0.026, 0.029, 0.012)
  }
  const pack = group(chest, student ? 0 : 0.044, 0.222, 0.186)
  let badge: { pin: T.Group; pigment: T.Color } | undefined
  if (student || (!official && i % 3 === 0)) {
    add(pack, bag, 0, 0, 0, 1, 1, 1, shape.pack)
    add(pack, 0x402038, 0, 0.074, 0.032, 0.313, 0.172, 0.141, oval)
    add(pack, girl ? 0xb75136 : 0x365488, 0, 0.092, 0.038, 0.306, 0.16, 0.142, oval)
    add(pack, bag, 0, 0.173, 0, 0.114, 0.05, 0.038, tube)
    for (const s of [-1, 1]) {
      add(pack, bag, s * 0.154, -0.068, 0.026, 0.061, 0.131, 0.105, oval)
      add(pack, 0x402237, s * 0.076, -0.013, 0.099, 0.027, 0.137, 0.025, cube)
      add(pack, gold, s * 0.076, -0.027, 0.116, 0.032, 0.029, 0.009, cube)
      add(pack, 0x4f2031, s * 0.076, -0.025, 0.122, 0.016, 0.014, 0.007, cube)
    }
    if (student) {
      add(pack, gold, 0, 0.057, 0.115, 0.036, 0.036, 0.007, cube, PI * 0.25)
      add(pack, 0x34c6cf, 0, 0.057, 0.12, 0.023, 0.023, 0.006, cube, PI * 0.25)
      add(pack, gold, 0.137, -0.095, 0.081, 0.008, 0.091, 0.009, tube)
      add(pack, girl ? 0xffb24f : 0x5adfea, 0.138, -0.146, 0.084, 0.035, 0.054, 0.026, oval)
      const pin = group(pack, -0.087, 0.095, 0.109)
      pin.rotation.y = -0.24
      add(pin, ink, 0, 0, 0, 0.105, 0.105, 0.016, cube, PI / 4)
      add(pin, gold, 0, 0, 0.01, 0.096, 0.096, 0.012, cube, PI / 4)
      add(pin, white, 0, 0, 0.019, 0.077, 0.077, 0.011, cube, PI / 4)
      badge = { pin, pigment: pieces.at(-1)!.c }
      pin.visible = false
      add(pin, white, 0.013, 0.016, 0.026, 0.024, 0.024, 0.005, cube, PI / 4)
    }
  }
  const hem: T.Group[] = []
  if (girl) {
    add(hips, ink, 0, -0.043, 0, 0.39, 0.178, 0.288, oval)
    for (let j = 0; j < 24; j++) {
      const a = (j * PI) / 12,
        fold = group(hips)
      fold.rotation.y = a
      fold.scale.set(1.29, 1, 1)
      add(fold, j % 2 ? 0x293460 : 0x394973, 0, 0, 0, 1, 1, 1, shape.pleat)
      add(fold, 0x182446, 0, -0.335, 0.205, 0.093, 0.033, 0.034, cube)
      add(fold, 0xf1c883, 0, -0.322, 0.222, 0.076, 0.007, 0.006, cube)
      hem.push(fold)
    }
  }
  const arms: T.Group[] = [],
    forearms: T.Group[] = [],
    legs: T.Group[] = [],
    knees: T.Group[] = [],
    ankles: T.Group[] = []
  const feet = [foot(), foot()]
  for (const s of [-1, 1]) {
    const leg = group(root, s * 0.088),
      knee = group(leg, 0, -thighLength),
      ankle = group(knee, 0, -shinLength)
    legs.push(leg)
    knees.push(knee)
    ankles.push(ankle)
    add(leg, girl ? 0x202540 : 0x313a56, 0, 0, 0, 1, 1, 1, shape.thigh)
    add(knee, ink, 0, -0.021, 0, 0.154, 0.138, 0.163)
    add(knee, ink, 0, 0, 0, girl ? 1 : 1.23, 1, 1, shape.shin)
    add(ankle, 0x442532, 0, 0, 0, 1, 1, 1, shape.boot)
    add(ankle, 0x211a30, 0, -0.045, -0.045, 0.148, 0.032, 0.263, oval)
    if (student) {
      add(ankle, 0x734436, 0, 0.038, -0.077, 0.129, 0.022, 0.051, oval)
      add(ankle, gold, 0, 0.049, -0.077, 0.049, 0.012, 0.023, cube)
    }
    const arm = group(chest, s * 0.203, 0.403, 0),
      forearm = group(arm, 0, -0.269, 0)
    arms.push(arm)
    forearms.push(forearm)
    add(arm, coat, 0, 0, 0, 1, 1, 1, shape.sleeve)
    if (student) add(forearm, gold, 0, -0.195, 0, 0.123, 0.014, 0.139, tube)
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
  let last = -1,
    crouch = 0,
    weight = 0,
    speed = 0
  return {
    root,
    pieces,
    distant: pieces.filter(({ p }) => Math.max(p.scale.x, p.scale.y, p.scale.z) > 0.055),
    hips,
    ankles,
    feet,
    pose(n: Person | Station, t: number, distant = false) {
      if (distant && t >= last && t - last < 1 / 15) return
      const player = 'player' in n,
        p = player ? n.player : n
      if (badge) {
        badge.pin.visible = player && !!n.pinColor
        if (player && n.pinColor) badge.pigment.setHex(n.pinColor)
      }
      const sitting = role === 'seat',
        lean = role === 'lean'
      const look = !player && n.phone,
        reading = look && !official
      const dt = Math.min(0.15, Math.max(0, t - last))
      const hit = player ? 0 : Math.max(0, n.hit)
      const punch = player ? Math.max(0, n.punch) : 0
      const kt = player && n.kick > 0 ? kickDuration - n.kick : -1
      const smooth = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b)
      const chamber = smooth(0, 0.15, kt) * (1 - smooth(0.38, kickDuration, kt))
      const extend = smooth(0.14, kickContact, kt) * (1 - smooth(0.31, 0.48, kt))
      const jab = smooth(0.0, 0.12, 0.38 - punch) * (1 - smooth(0.15, 0.38, 0.38 - punch))
      const hurt = official ? smooth(0, 0.55, hit) : smooth(0.2, 1.5, hit)
      const plantKick = smooth(0, 0.08, kt) * (1 - smooth(kickDuration - 0.12, kickDuration, kt))
      const action = Math.max(jab, plantKick)
      const snap = t < last || t - last > 0.28
      const axis = Math.atan2(sin(p.yaw - root.rotation.y), cos(p.yaw - root.rotation.y))
      root.rotation.y += axis * (snap ? 1 : 1 - Math.exp(-dt * (kt >= 0 || punch > 0 ? 29 : 16)))
      const moving = Math.min(1, p.walk * 1.6)
      weight = snap ? moving : T.MathUtils.damp(weight, moving, 15, dt)
      speed = snap ? p.walk : T.MathUtils.damp(speed, p.walk, 13, dt)
      last = t
      const walk = weight * (1 - action),
        sprint = Math.min(1, speed / 4.3)
      const cycle = n.stride * PI
      const breath = sin(2.48 * t + i * 0.7)
      const location = worldPoint(p)
      root.position.set(location.x, location.y, location.z)
      const l = p.stair
      const at = l ? progress(p, l) : 0
      const slope = l ? (drop(l, at + 0.58) - drop(l, at - 0.58)) / 0.72 : 0
      let limit = Infinity
      for (let k = 0; k < 2; k++) {
        const s = k ? 1 : -1
        limit = Math.min(
          limit,
          plant(feet[k], p, scale, root.rotation.y, t, s, n.stride, speed, walk, sprint),
        )
        if (sitting) feet[k].forward = 0.39
        if (lean) feet[k].forward = 0.098 + s * 0.061
      }
      const movingHip = 0.799 - 0.147 * slope
      const rest = 0.839 + (feet[0].ground + feet[1].ground) / (2 * scale)
      // Flex both legs before stepping off either end of a moving belt.
      const upright = l?.moving ? smooth(0.32, 1.16, Math.min(at, run - at)) : 1
      crouch = player ? T.MathUtils.damp(crouch, n.search.hiding ? 1 : 0, 13, dt) : 0
      const hip = sitting
        ? 0.54
        : Math.min(
            limit,
            T.MathUtils.lerp(movingHip, rest, (1 - walk) * upright) -
              0.055 * chamber -
              0.22 * crouch +
              0.044 * extend +
              0.004 * breath,
          )
      const phase = T.MathUtils.clamp((feet[1].forward - feet[0].forward) * 1.86, -1, 1) * walk
      hips.position.set(-0.058 * chamber + 0.014 * phase, hip, 0)
      hips.rotation.y = -phase * 0.1 + 0.32 * extend
      hips.rotation.z = phase * 0.043 + 0.066 * chamber
      for (let k = 0; k < 2; k++) {
        const s = k ? 1 : -1
        const f = phase * s
        const joint = bend(feet[k], hip, scale)
        legs[k].position.y = hip
        legs[k].rotation.set(joint.upper, 0, 0)
        knees[k].rotation.x = joint.knee
        ankles[k].rotation.x = joint.ankle
        arms[k].rotation.set(
          reading ? 0.295 : -f * (0.26 + 0.45 * sprint),
          reading ? s * 0.425 : 0,
          reading ? 0 : s * (0.126 + 0.077 * walk),
          'YXZ',
        )
        forearms[k].rotation.x = reading
          ? 1.55
          : 0.16 + walk * (0.28 + 0.55 * sprint) + 0.96 * crouch
        arms[k].rotation.z += s * 0.19 * crouch
      }
      if (chamber > 0) {
        legs[1].rotation.set(
          T.MathUtils.lerp(legs[1].rotation.x, 1.41, chamber) + 0.51 * extend,
          -0.16 * extend,
          0.105 * chamber,
        )
        knees[1].rotation.x = T.MathUtils.lerp(knees[1].rotation.x, -1.89, chamber) + 1.74 * extend
        ankles[1].rotation.x = T.MathUtils.lerp(ankles[1].rotation.x, 0.23, chamber) - 0.58 * extend
        feet[1].lift += chamber * 0.6
        arms[0].rotation.x += chamber * 0.64
        arms[1].rotation.x -= chamber * 0.62
        for (let k = 0; k < 2; k++) {
          forearms[k].rotation.x += chamber * (k ? 0.9 : 1.25)
          arms[k].rotation.z += (k ? 1 : -1) * chamber * 0.48
        }
      }
      if (jab) {
        arms[1].rotation.x = 1.48 * jab
        arms[1].rotation.y = -0.28 * jab
        forearms[1].rotation.x = 0.18 + 1.1 * (1 - jab)
        forearms[0].rotation.x += 1.6 * jab
      }
      for (let j = 0; j < hem.length; j++) {
        const a = (j * PI) / 12,
          front = Math.max(0, -cos(a))
        const step = Math.max(0, legs[sin(a) >= 0 ? 1 : 0].rotation.x)
        hem[j].rotation.set(front * (step * 0.67 + 0.31 * chamber) + 0.028 * breath, a, 0, 'XYZ')
        hem[j].scale.z = 1 + 0.34 * walk + 0.28 * chamber + 0.021 * sin(t * 3 + j)
      }
      phone.visible = look
      if (staff && look) {
        arms[1].rotation.x = 1.22
        forearms[1].rotation.x = 2.44
        phone.position.set(0.203, 0.618, -0.064)
        phone.rotation.set(-0.25, PI / 2, 0)
      }
      chest.rotation.set(
        (lean ? 0.2 : sitting ? -0.125 : -walk * 0.16 * sprint) +
          hurt * 0.28 +
          0.29 * extend -
          0.17 * jab -
          0.31 * crouch,
        0.19 * phase + 0.38 * jab - 0.55 * extend + 0.03 * breath,
        0.19 * chamber - phase * 0.047,
      )
      head.rotation.set(
        reading
          ? -0.36
          : breath * 0.028 + 0.085 * walk - 0.16 * extend - 0.25 * hurt + 0.22 * crouch,
        reading ? -0.1 : sin(t * 0.82 + i) * 0.118 - 0.12 * phase + 0.24 * extend - 0.26 * jab,
        -0.095 * chamber,
      )
      const blink = 1 - smooth(0.015, 0.082, Math.abs(((t + i * 0.721) % 4.13) - 2.38))
      for (const eye of eyes) eye.scale.y = Math.max(0.09, 1 - blink - 0.76 * hurt)
      mouth.scale.y = 0.007 + 0.027 * hurt
      hairRig.rotation.set(
        -0.062 - 0.17 * walk + 0.08 * phase + 0.2 * extend,
        0.106 * phase,
        0.05 * breath,
      )
      ribbonRig.rotation.set(
        -0.11 - 0.24 * walk - 0.14 * phase + 0.13 * extend,
        0.135 * phase,
        0.11 * sin(t * 3) + 0.2 * chamber,
      )
      for (let j = 0; j < locks.length; j++)
        locks[j].rotation.x = -0.16 - 0.05 * sin(t * 2 + j * 0.41) - 0.12 * walk
      pack.rotation.x = -0.12 - 0.06 * walk * cos(cycle * 2)
      pack.position.y = 0.213 + 0.022 * walk * sin(cycle * 2 - 0.57)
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
  const stamp = shadow()
  let overflowWarned = false
  const warnOverflow = () => {
    if (overflowWarned) return
    overflowWarned = true
    console.warn('station-people: instance batch capacity exceeded; extra parts skipped')
  }
  const shades = new T.InstancedMesh(stamp.geometry, stamp.material, figures.length * 3)
  shades.instanceMatrix.setUsage(T.DynamicDrawUsage)
  shades.frustumCulled = false
  scene.add(shades)
  function shadeAt(x: number, y: number, z: number, w: number, d: number, angle: number) {
    if (shades.count >= shades.instanceMatrix.count) return warnOverflow()
    stamp.rotation.set(-PI / 2, angle, 0, 'YXZ')
    stamp.position.set(x, y, z)
    stamp.scale.set(w, d, 1)
    stamp.updateMatrix()
    shades.setMatrixAt(shades.count++, stamp.matrix)
  }
  const material = celPaint('character')
  const hair = celPaint('hair')
  function makeBatch(source: T.BufferGeometry) {
    const side = source === shape.lock ? 1 : source === shape.fringe ? -1 : 0
    const capacity = figures.length * 88
    // The geometry is shared across games, but the per-instance tints are not.
    const tint = side
      ? new T.InstancedBufferAttribute(new Float32Array(capacity * 4), 4).setUsage(
          T.DynamicDrawUsage,
        )
      : undefined
    const geometry = tint ? source.clone().setAttribute('strandTint', tint) : source
    const mesh = new T.InstancedMesh(geometry, tint ? hair : material, capacity)
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
    return { mesh, tint, side }
  }
  const instances = new Map<T.BufferGeometry, ReturnType<typeof makeBatch>>()
  const frustum = new T.Frustum(),
    projection = new T.Matrix4()
  const bounds = new T.Sphere(new T.Vector3(), 1.24)
  return (time: number, showPlayer: boolean, camera: T.PerspectiveCamera) => {
    // Off-screen actors still run their simulation. Only animate and upload visible rigs.
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(
      projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    for (const { mesh } of instances.values()) mesh.count = 0
    shades.count = 0
    const cast = [sim, ...sim.passengers, sim.staff, sim.officer]
    figures.forEach((f, i) => {
      const n = cast[i]
      if (!n || (i === 0 && !showPlayer)) return
      const center = 'player' in n ? n.player : n
      const loc = worldPoint(center)
      if (Math.abs(loc.y - camera.position.y) > 5.1 && !center.stair) return
      bounds.center.set(loc.x, loc.y + 0.92, loc.z)
      if (!frustum.intersectsSphere(bounds)) return
      const distanceSq = bounds.center.distanceToSquared(camera.position)
      if (distanceSq > 45 * 45 && i > 0 && i <= sim.passengers.length) return
      const distant =
        !('player' in n) && i <= sim.passengers.length && distanceSq > 144 && n.hit <= 0
      f.pose(n, time, distant)
      // One instanced draw for the soft ambient patch and nearby shoe prints.
      // On a flight the prints belong to separate treads, never to the ramp.
      if (!center.stair) shadeAt(loc.x, loc.y + 0.021, loc.z, 1.03, 0.62, 0)
      if (distanceSq < 81 || center.stair) {
        const yaw = f.root.rotation.y
        for (let k = 0; k < 2; k++) {
          const sole = f.feet[k]
          const weight = 1 - T.MathUtils.smoothstep(sole.lift, 0.005, 0.23)
          if (weight <= 0) continue
          const e = f.ankles[k].matrixWorld.elements
          const x = e[12] - 0.036 * sin(yaw)
          const z = e[14] - 0.036 * cos(yaw)
          shadeAt(
            x,
            loc.y + sole.ground + 0.026,
            z,
            0.255 * weight,
            (center.stair ? 0.245 : 0.395) * weight,
            yaw,
          )
        }
      }
      for (const { p, c, highlight } of distant ? f.distant : f.pieces) {
        if (!p.visible || !p.parent!.visible) continue
        let batch = instances.get(p.geometry)
        if (!batch) {
          batch = makeBatch(p.geometry)
          instances.set(p.geometry, batch)
        }
        const { mesh, tint, side } = batch
        if (mesh.count >= mesh.instanceMatrix.count) {
          warnOverflow()
          continue
        }
        const index = mesh.count++
        mesh.setMatrixAt(index, p.matrixWorld)
        mesh.setColorAt(index, c)
        if (tint) {
          if (highlight) tint.setXYZW(index, highlight.r, highlight.g, highlight.b, side)
          else tint.setXYZW(index, 0, 0, 0, 0)
        }
      }
    })
    shades.instanceMatrix.needsUpdate = true
    for (const { mesh: b, tint } of instances.values()) {
      if (!b.count) continue
      for (const attribute of [b.instanceMatrix, b.instanceColor, tint]) {
        if (!attribute) continue
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, b.count * attribute.itemSize)
        attribute.needsUpdate = true
      }
    }
  }
}
