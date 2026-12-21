import * as T from 'three'
import type { Rect } from './station.ts'
import {
  squares,
  bikeRacks,
  books,
  courtSeats,
  flowerBeds,
  fountain,
  piano,
  streetSeats,
  upperTrees,
} from './district.ts'
type Tools = {
  part: (
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    geo?: T.BufferGeometry,
    ry?: number,
    rz?: number,
    rx?: number,
  ) => void
  board: (
    jp: string,
    en: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    angle?: number,
    color?: string,
    light?: string,
  ) => void
  strip: (x: number, z: number, length: number, across?: boolean) => void
  shadow: (x: number, z: number, w: number, d: number) => void
  box: T.BufferGeometry
  ball: T.BufferGeometry
  drum: T.BufferGeometry
  bright: T.BufferGeometry
  layer: () => T.Group
}
const { sin, cos, PI, abs } = Math
const timber = 0x93482f,
  pine = 0x175550,
  ink = 0x1a3043,
  parchment = 0xffe8c1,
  brass = 0xedb966,
  steel = 0x607583,
  jade = 0x308e7d,
  plum = 0x6f3048,
  milk = 0xfff8de
const leaf = new T.IcosahedronGeometry(0.5, 0)
const ring = new T.TorusGeometry(0.46, 0.036, 5, 20)
const colors = [0xe89d5d, 0x9c2447, 0x6caeb5, 0xffedb1, 0x28856b, 0x44446e]
export function districtArt({ part, board, strip, shadow, box, ball, drum, bright, layer }: Tools) {
  // Facing along X, with mullions and a recessed gallery under the main sign.
  function facade(
    x: number,
    z: number,
    span: number,
    face: number,
    jp: string,
    en: string,
    color: string,
    trim: number,
    base = 0,
  ) {
    const a = (face * PI) / 2
    const glass = 0x27516a
    part(0xd5c5ae, x - face * 4, base + 3, z, 7.98, 17.6, span)
    for (let floor = 0; floor < 4; floor++) {
      const y = base - 3.5 + floor * 4
      part(glass, x + face * 0.04, y, z, 0.1, 3.25, span - 0.14)
      part(0x6296aa, x + face * 0.104, y + 0.77, z, 0.035, 1.65, span - 0.24)
      part(trim, x + face * 0.18, y + 1.68, z, 0.45, 0.29, span)
      for (let u = 1.4; u < span; u += 2.7) {
        part(0xe9dec6, x + face * 0.2, y, z - span / 2 + u, 0.22, 3.14, 0.12)
        part(
          0xffecb6,
          x + face * 0.15,
          y + 1.15,
          z - span / 2 + u + 0.63,
          0.025,
          0.065,
          1.11,
          bright,
        )
      }
    }
    part(trim, x + face * 0.8, base + 3.66, z, 2.1, 0.35, span)
    for (let i = 0; i < 10; i++)
      part(
        0xffebad,
        x + face * 1.55,
        base + 3.45,
        z + ((i - 4.5) * span) / 10,
        0.19,
        0.054,
        1.3,
        bright,
      )
    part(0x513f34, x + face * 0.32, base + 5, z, 0.36, 2.14, 11.85)
    board(jp, en, x + face * 0.53, base + 5, z, 11.65, 1.98, a, color)
    for (const s of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const u = z + s * (3 + j * 2.96)
        part(trim, x + face * 0.24, base + 1.735, u, 0.28, 3.46, 2.74)
        part(0x284358, x + face * 0.385, base + 1.71, u, 0.04, 3.08, 2.36)
        part(0x4c7388, x + face * 0.411, base + 2.24, u, 0.016, 1.94, 2.28)
        part(0xd5ab73, x + face * 0.43, base + 1.03, u, 0.06, 0.14, 2.32)
        for (let k = 0; k < 5; k++) {
          const h = 0.22 + abs(sin(k + j * 2)) * 0.32
          part(
            colors[(j + k) % 6],
            x + face * 0.425,
            base + 1.11 + h * 0.5,
            u + 0.41 * (k - 2),
            0.055,
            h,
            0.31,
          )
        }
      }
    }
  }
  function surroundings() {
    // The plinths tie elevated plazas to the street behind the platform.
    for (const { x, z, w, d } of squares) {
      part(0x826e62, x, -0.33, z, w, 0.65, d)
      part(0xe6d1ba, x, -0.21, z, w + 0.05, 0.15, d + 0.05)
    }
    for (const [x, z, w, d] of [
      [56.5, -26, 13, 23],
      [56.5, 25, 12, 24],
      [-54, 28, 13, 20],
    ]) {
      part(0x466379, x, -3.1, z, w, 5.28, d)
      for (const side of [-1, 1])
        for (let u = 1; u < d; u += 2.5)
          part(0xcac0b3, x + side * w * 0.5, -3.1, z - d * 0.5 + u, 0.55, 5.3, 0.26)
    }
    for (const [x, z] of [
      [35, 56],
      [54, 56],
      [55, 42],
      [43, -26],
      [47, 22],
      [-45.7, 28],
    ]) {
      part(0x838685, x, -3.4, z, 0.8, 5.92, 0.8, drum)
      part(steel, x, -0.55, z, 2.4, 0.82, 2.4, drum)
    }
    facade(64.24, -26, 27, -1, 'アクタ西宮', 'ACTA  •  LIBRARY WALK', '#8d2946', plum)
    facade(64.24, 25, 34, -1, '阪急西宮ガーデンズ', 'NISHINOMIYA GARDENS', '#166255', pine)
    facade(
      -61.24,
      28,
      27,
      1,
      '兵庫県立芸術文化センター',
      'HYOGO PERFORMING ARTS CENTER',
      '#592647',
      0x8e432e,
    )
    facade(-49.33, -33.3, 22, 1, '甲風園', 'KOFUEN  •  NORTH SQUARE', '#244157', 0x6f493a, -5.36)
    // Broken-up residential skyline behind the railway, never across a live rail.
    for (const side of [-1, 1]) {
      for (let j = 0; j < 8; j++) {
        const x = side * (19 + j * 7.1),
          z = -53 - abs(sin(j * 45)) * 7
        const h = 6 + abs(cos(j * 5.35)) * 9
        part([0xb29a89, 0xc6c9ba, 0xe4cfb4][j % 3], x, h / 2 - 6, z, 6.8, h, 9)
        for (let y = -4.4; y < h - 6; y += 3) {
          part(0x456f85, x, y, z + 4.54, 6, 1.64, 0.18)
          part(0xb0b2a9, x, y - 0.78, z + 4.94, 6.6, 0.48, 1.1)
          part(0x7a93a1, x, y - 0.38, z + 5.31, 6.55, 0.56, 0.09)
        }
        part(steel, x, h - 5.62, z, 2.35, 0.81, 2.35)
      }
    }
    // Distant ridge and local buildings behind the ends of the tracks.
    for (let i = -8; i <= 8; i++) {
      part(
        i % 2 ? 0x679887 : 0x46788a,
        i * 11,
        -6,
        -81 + sin(i) * 5,
        47,
        31 + cos(i * 13) * 12,
        30,
        leaf,
        i * 0.2,
      )
    }
    for (const [x, z] of [
      [4, -73],
      [78, 3],
      [-75, -4],
    ]) {
      for (let i = -2; i <= 2; i++) {
        const xx = x + (z < -60 ? i * 7 : 0),
          zz = z + (z < -60 ? 0 : i * 6)
        const h = 8 + abs(sin(i * 43.4)) * 6
        part(0xc0b59f, xx, h / 2 - 6, zz, 7, h, 7)
        for (let y = -4.3; y < h - 6.7; y += 2.86) part(0x68859a, xx, y, zz, 7.08, 1.53, 7.09)
      }
    }
    for (const u of [-6.6, 16.6]) {
      for (const side of [-1, 1]) part(steel, u + side * 0.75, -5.71, -66, 0.13, 0.16, 21)
      part(0x504a4b, u, -5.97, -66, 3.93, 0.32, 21)
      for (let j = 0; j < 20; j++) part(0x4b3836, u, -5.81, -56 - j, 2.65, 0.13, 0.26)
      for (const v of [-61, -69]) {
        for (const side of [-1, 1]) part(steel, u + side * 2.41, -2.9, v, 0.155, 6, 0.155)
        part(ink, u, 0.096, v, 5.1, 0.19, 0.16)
      }
    }
    // Low arcade framing the train view and the bus forecourt.
    for (const [x, z, n] of [
      [-42, 47, 6],
      [32, 47, 3],
      [-39, -20.8, 3],
    ]) {
      for (let j = 0; j < n; j++) {
        const xx = x + j * 5.6,
          h = 4.4 + abs(cos(xx)) * 5
        part(j % 2 ? 0xb78373 : 0xe2c8af, xx, h * 0.5 - 6, z, 5.57, h, 6.8)
        part(0x517283, xx, -3.8, z, 5.24, 2.96, 6.93)
        part(j % 2 ? plum : pine, xx, -2, z, 5.55, 0.35, 8.2)
        if (h > 7.5) part(0x668ea4, xx, -0.2, z, 4.36, 1.65, 6.94)
      }
    }
  }
  function seat({ x, z, w }: Rect) {
    const side = z === -126 || z === -70.8 || z === -34.5 || z === 15 || z === 19.5 ? -1 : 1
    for (const s of [-1, 1]) {
      part(ink, x + s * (w * 0.41), 0.27, z, 0.15, 0.54, 0.64)
      part(steel, x + s * (w * 0.41), 0.57, z + side * 0.32, 0.11, 0.82, 0.1)
    }
    for (let j = -2; j <= 2; j++)
      part(j % 2 ? 0xb96b3c : 0xd98d52, x, 0.48, z + j * 0.14, w, 0.095, 0.125)
    for (let j = 0; j < 3; j++) part(0xc67c4e, x, 0.7 + j * 0.13, z + side * 0.31, w, 0.106, 0.1)
    shadow(x, z, w * 1.5, 1.95)
  }
  function tree({ x, z, w, d }: Rect, flower: boolean) {
    part(0x996e52, x, 0.25, z, w, 0.5, d)
    part(0xe9d2a1, x, 0.5, z, w + 0.06, 0.11, d + 0.06)
    part(0x437350, x, 0.59, z, w - 0.22, 0.14, d - 0.22)
    part(0x774125, x, 1.72, z, 0.29, 2.4, 0.29, drum)
    const petals = flower
      ? [0xe8919c, 0xf28d9f, 0xffbfd0, 0xffdecd]
      : [0x1b6c50, 0x2a9567, 0x88be52, 0xb4d356]
    for (let i = 0; i < 19; i++) {
      const radius = Math.sqrt(i / 19) * 1.39,
        a = i * 2.4
      const dy = sin(i * 18.3) * 0.4
      part(
        petals[Math.max(0, Math.min(3, Math.floor(2 + dy * 4)))],
        x + sin(a) * radius,
        4.12 - radius * 0.78 + dy,
        z + cos(a) * radius,
        1.97,
        1.44,
        1.78,
        leaf,
        a,
      )
    }
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4
      part(timber, x + 0.43 * sin(a), 2.52, z + 0.43 * cos(a), 0.13, 1.6, 0.13, drum, a, 0, 0.74)
    }
    shadow(x, z, 5, 4.4)
  }
  function bed({ x, z, w, d }: Rect) {
    part(0xdfb98d, x, 0.29, z, w, 0.58, d)
    part(0x365f50, x, 0.64, z, w - 0.12, 0.24, d - 0.14)
    for (let i = 0; i < d * 5; i++) {
      const u = x + sin(i * 3.8) * 0.24,
        v = z - d / 2 + i / 5 + 0.08
      part(i % 2 ? 0x539953 : 0x78b849, u, 0.77, v, 0.42, 0.48, 0.48, leaf, i)
      part(
        [0xf98574, 0xffcb68, 0xffadc3, 0xfff1ad, 0xd26a99][i % 5],
        u,
        0.96 + 0.08 * sin(i),
        v,
        0.23,
        0.24,
        0.24,
        leaf,
      )
    }
    shadow(x, z, w + 0.9, d * 1.6)
  }
  const furnish = (test: (b: Rect) => boolean) => {
    upperTrees.filter(test).forEach((b) => tree(b, b.x < 0 || b.z < 0))
    courtSeats.filter(test).forEach(seat)
    flowerBeds.filter(test).forEach(bed)
  }
  function arcade() {
    furnish((b) => b.z < 0)
    strip(54.5, -27, 13, true)
    // Three centred barrel-vault trusses, supported at the edges of the terrace.
    for (let x = 50; x < 64; x += 3) {
      for (let i = -8; i <= 8; i++) {
        const a = (i * PI) / 24
        part(
          0x234762,
          x,
          2.7 + 4.1 * cos(a),
          -26 + 13.35 * sin(a),
          0.19,
          0.19,
          1.8,
          box,
          0,
          0,
          Math.atan((0.307 * sin(a)) / cos(a)),
        )
      }
      for (const s of [-1, 1]) part(0x455368, x, 2.35, -26 + 11.85 * s, 0.18, 4.7, 0.19)
    }
    for (let i = -4; i <= 4; i++) {
      const a = (i * PI) / 12
      part(
        i % 2 ? 0x9db2b5 : 0x385465,
        56.5,
        2.81 + 4.1 * cos(a),
        -26 + 13.35 * sin(a),
        15,
        0.1,
        0.1,
      )
    }
    // Pendants and paired overhead clock faces use the same clock as the station.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const z = -26 + s * (3.24 + i * 2.35)
        part(ink, 53, 5.38 - i * 0.27, z, 0.046, 2.3, 0.046)
        part(0xf4bc68, 53, 4.25 - i * 0.27, z, 0.57, 0.38, 0.57, drum)
        part(0xffe697, 53, 4.07 - i * 0.27, z, 0.46, 0.26, 0.46, ball)
      }
      part(ink, 53, 5.96, -26 + s * 0.34, 0.082, 1.68, 0.085)
    }
    part(brass, 53, 4.49, -26, 2.25, 0.39, 2.25, drum, 0, PI / 2)
    const { x, z } = books
    part(0x934534, x, 0.84, z, 3.3, 1.68, 3.74)
    part(0xf3c27e, x, 1.71, z, 3.44, 0.17, 3.84)
    part(0x6d3040, x, 2.03, z, 2.96, 0.55, 0.13)
    for (const s of [-1, 1]) {
      board(
        '街の本棚',
        'OPEN LIBRARY',
        x,
        2.04,
        z + s * 0.075,
        2.9,
        0.53,
        s < 0 ? PI : 0,
        '#893344',
      )
      for (let row = 0; row < 3; row++) {
        const y = 0.16 + row * 0.5
        part(0x472d2d, x + 1.64 * s, y + 0.21, z, 0.11, 0.43, 3.43)
        for (let j = -11; j <= 11; j++) {
          const h = 0.23 + 0.16 * abs(cos(j * 1.25 + row))
          part(colors[(j + row + 12) % 6], x + s * 1.67, y + h / 2, z + j * 0.146, 0.09, h, 0.134)
        }
      }
    }
    shadow(x, z, 6.5, 7.1)
    for (const s of [-1, 1]) {
      part(0x7a3948, 56.5, 0.009, -26 + s * 4.28, 14.96, 0.016, 0.17)
      part(0x806150, 56.5, 0.01, -26 + s * 3.94, 14.96, 0.018, 0.07)
    }
  }

  // Render all the beads of water in one small independent instance batch.
  const droplets = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.5, 0),
    new T.MeshBasicMaterial({ color: 0xcfffff }),
    84,
  )
  const m = new T.Matrix4()
  droplets.instanceMatrix.setUsage(T.DynamicDrawUsage)
  droplets.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 3)
  function tide(time: number, x: number, z: number) {
    if (Math.hypot(x - fountain.x, z - fountain.z) > 42) return
    for (let i = 0; i < droplets.count; i++) {
      const jet = i % 12
      const a = (jet * PI) / 6
      const t = (time * (0.82 + 0.06 * (jet % 2)) + Math.floor(i / 12) / 7 + 0.37 * jet) % 1
      const r = 0.24 + t * 1.49
      const y =
        0.86 - 0.39 * t + 4 * t * (1 - t) * (1.1 + 0.45 * (jet % 2) + 0.21 * sin(3 * time + jet))
      m.makeScale(0.072, 0.086 + 0.17 * abs(1 - 2 * t), 0.072)
      m.setPosition(r * cos(a), y, r * sin(a))
      droplets.setMatrixAt(i, m)
    }
    droplets.instanceMatrix.needsUpdate = true
  }
  function garden() {
    furnish((b) => b.x > 0 && b.z > 0 && b.z < 39)
    strip(51.5, 22, 6, true)
    strip(53, 30.25, 16.5)
    strip(54, 38.5, 2, true)
    const { x, z } = fountain
    shadow(x, z, 7, 7)
    for (const [width, height, y, c] of [
      [4.18, 0.4, 0.2, 0x97654b],
      [4.32, 0.13, 0.44, 0xf2ce96],
      [3.89, 0.07, 0.49, 0x42b8c5],
      [0.91, 0.92, 0.8, pine],
      [1.26, 0.14, 1.26, brass],
      [0.58, 0.62, 1.6, jade],
      [0.72, 0.18, 1.94, brass],
    ]) {
      part(c, x, y, z, width, height, width, drum)
    }
    part(0xfebb4f, x, 2.26, z, 0.64, 0.71, 0.64, leaf, 0.7)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6
      part(
        0x8ee6e3,
        x + sin(a) * 1.64,
        0.532,
        z + cos(a) * 1.64,
        0.27,
        0.024,
        0.17,
        ring,
        a,
        0,
        PI / 2,
      )
      part(
        i % 2 ? 0xabc9b6 : 0x6a9f8c,
        x + sin(a) * 3.46,
        0.008,
        z + cos(a) * 3.46,
        1.54,
        0.013,
        0.27,
        box,
        a,
      )
      part(0x8ce7ec, x + sin(a) * 0.35, 0.84, z + cos(a) * 0.35, 0.09, 0.71, 0.08, drum, a, 0, 0.22)
    }
    droplets.position.set(x, 0, z)
    layer().add(droplets)
    // Wisteria arbors above each bank of flower beds.
    for (const s of [-1, 1]) {
      for (const a of [14, 35.5]) {
        const zz = a === 14 ? 1 : -1
        if (s === 1) part(pine, x, 3.77, a, 11.3, 0.21, 0.24)
        part(timber, x + 5 * s, 1.86, a, 0.21, 3.74, 0.22)
        if (s === 1) part(pine, x, 3.97, a + zz * 2, 11, 0.19, 0.24)
        for (let i = 0; i < 8; i++) {
          const xx = x + s * (0.33 + i * 0.72)
          part(0xb07649, xx, 4.15, a + zz, 0.235, 0.2, 3.8)
          if (i >= 5) continue
          for (let j = 0; j < 4; j++) {
            const u = xx + 0.27 * sin(j * 7.2 + i),
              v = a + zz * (2.4 + cos(j * 3.33) * 0.6)
            part(j % 2 ? 0x6d9951 : 0x407d57, u, 4.36, v, 0.98, 0.54, 1, leaf)
            part(
              j % 2 ? 0x9e8ec8 : 0xcbb4ed,
              u,
              4.06 - 0.35 * abs(sin(i + j)),
              v,
              0.26,
              0.81,
              0.28,
              leaf,
            )
          }
        }
      }
    }
  }
  function promenade() {
    furnish((b) => b.z >= 39)
    strip(55, 47.25, 17.5)
    strip(41.1, 56, 27.8, true)
    for (const x of [53, 57]) {
      part(pine, x, 3.8, 46, 0.2, 0.26, 15)
      for (const z of [42.5, 46, 49.5]) {
        part(timber, x, 1.83, z, 0.2, 3.68, 0.2)
        part(0xfff2bb, x, 2.85, z, 0.48, 0.47, 0.48, bright)
        part(pine, x, 3.15, z, 0.56, 0.14, 0.56)
      }
    }
    for (let z = 39; z <= 53; z += 1.35) part(0xb57848, 55, 3.95, z, 6, 0.18, 0.24)
    for (const [x, z, jp, en, angle] of [
      [55, 51.9, '↑ 噴水の庭', 'GARDEN TERRACE', 0],
      [55, 40, '南東改札口 →', 'STATION  •  SOUTHEAST', PI],
    ] as const) {
      board(jp, en, x, 3.08, z, 4, 0.89, angle, '#165954')
      part(pine, x, 3.12, z - 0.09 * cos(angle), 4.14, 1.05, 0.13)
      for (const s of [-1, 1]) part(pine, x + s * 1.71, 3.77, z, 0.052, 0.55, 0.052)
    }
    // Small wayfinding medallions in the terrace paving.
    for (let x = 34; x < 54; x += 1.6) {
      for (const s of [-1, 1]) {
        part(s === -1 ? 0x915844 : 0x39786b, x, 0.011, 56 + 1.93 * s, 0.51, 0.016, 0.51, box, 0.785)
      }
    }
  }
  function arts() {
    furnish((b) => b.x < 0)
    strip(-45, 29.99, 5, true)
    const { x, z } = piano
    const black = 0x131827
    part(0x653d38, x, 0.13, z, 4.8, 0.26, 4.6)
    part(0xaa6442, x, 0.26, z, 4.79, 0.075, 4.59)
    for (let j = -8; j <= 8; j++) part(0x7e4737, x + 0.275 * j, 0.3, z, 0.021, 0.012, 4.58)
    shadow(x, z, 8, 7.7)
    for (const [u, v] of [
      [0.85, -1.18],
      [0.85, 1.18],
      [-1.44, 0.22],
    ]) {
      part(black, x + u, 0.77, z + v, 0.21, 0.93, 0.21)
      part(brass, x + u, 0.38, z + v, 0.24, 0.11, 0.24)
    }
    part(black, x + 0.08, 1.37, z, 1.76, 0.48, 2.91)
    part(black, x - 0.65, 1.37, z + 0.23, 2.41, 0.48, 2.31, drum)
    part(brass, x - 0.13, 1.61, z, 1.8, 0.045, 2.62)
    for (let i = 0; i < 31; i++) {
      const u = z + (i - 15) * 0.085
      part(milk, x + 1.18, 1.23, u, 0.5, 0.11, 0.081)
      if (![2, 6].includes(i % 7) && i < 30)
        part(black, x + 1.09, 1.316, u + 0.042, 0.26, 0.075, 0.044)
      part(0xc38942, x - 0.12, 1.65, u, 1.6, 0.013, 0.017)
    }
    part(black, x - 0.29, 2.25, z, 2.48, 0.12, 2.91, box, 0, 0.53)
    part(black, x - 0.29, 1.91, z + 1.31, 0.065, 1.44, 0.065, box, 0, -0.76)
    part(0x502f24, x + 1.88, 0.67, z, 0.56, 0.23, 1.08)
    for (const s of [-1, 1]) {
      part(timber, x + 1.88, 0.49, z + s * 0.38, 0.42, 0.37, 0.11)
      part(black, x + 1.19, 1.25, z + 1.4 * s, 0.53, 0.33, 0.13)
      part(0xecc776, x + 1.19, 1.37, z + 1.4 * s, 0.55, 0.034, 0.136)
    }
    // Music staff in brass on the stage entrance and contrasting recital posters.
    for (let j = 0; j < 5; j++) part(brass, -60.62, 7.38 + 0.24 * j, 28, 0.1, 0.054, 18)
    for (let j = 0; j < 9; j++) {
      const zz = 20 + j * 2,
        y = 7.45 + 0.24 * ((j * 7) % 5)
      part(0xfad582, -60.53, y, zz, 0.12, 0.49, 0.75, ball)
      part(0xfad582, -60.53, y + 0.64, zz + 0.31, 0.12, 1.38, 0.085)
    }
    for (const side of [-1, 1]) {
      const zz = 28 + side * 6.37
      const angle = side === 1 ? PI : 0
      const wallZ = 28 + side * 10.98
      for (let i = 0; i < 16; i++)
        part(i % 2 ? 0x612a26 : 0x993e32, -60 + i * 1.06, 2.93, wallZ, 0.96, 5.87, 0.19)
      board(
        '室内楽の午後',
        'CHAMBER MUSIC  •  HALL A',
        -52,
        2.61,
        wallZ - side * 0.13,
        6,
        1.2,
        angle,
        '#502c4b',
      )
      for (const x of [-56, -48]) {
        part(brass, x, 2.61, wallZ - side * 0.13, 0.2, 4.3, 0.21)
        part(0xffd783, x, 4.92, wallZ - side * 0.33, 0.51, 0.56, 0.52, ball)
      }
      part(plum, -60.7, 1.66, zz, 0.08, 2.8, 2.15)
      part(brass, -60.62, 2.05, zz, 0.06, 1.38, 1.38, drum, 0, PI / 2)
      board('音楽のまち', 'NISHINOMIYA', -60.62, 0.86, zz, 1.78, 0.53, PI / 2, '#6a2049')
    }
    for (let i = 0; i < 18; i++) {
      part(0xb06f42, -52, 6.08, 17.8 + i * 1.2, 18, 0.2, 0.27)
    }
    for (const s of [-1, 1]) part(0x5b3130, -52 + 7.68 * s, 5.85, 28, 0.25, 0.36, 22)
  }

  function street() {
    for (const b of streetSeats) seat(b)
    for (const { x, z, w } of bikeRacks) {
      part(steel, x, 0.12, z, w, 0.22, 0.36)
      for (let j = -1; j <= 1; j++) {
        const xx = x + j * 1.73
        for (const d of [-1, 1]) {
          part(ink, xx + d * 0.495, 0.34, z, 0.69, 0.69, 0.69, ring)
          part(steel, xx + d * 0.495, 0.34, z, 0.11, 0.11, 0.11, ball)
          part(colors[j + 1], xx + d * 0.32, 0.51, z, 0.056, 0.53, 0.056, box, 0, -d * 0.79)
          part(colors[j + 1], xx + d * 0.175, 0.63, z, 0.056, 0.56, 0.056, box, 0, d * 0.4)
        }
        part(colors[j + 1], xx, 0.76, z, 0.64, 0.056, 0.056)
        part(ink, xx - 0.22, 0.92, z, 0.24, 0.075, 0.16)
        part(steel, xx + 0.32, 0.86, z, 0.052, 0.45, 0.052)
        part(ink, xx + 0.32, 1.07, z, 0.06, 0.06, 0.53)
        part(0x896347, xx + 0.58, 0.79, z, 0.42, 0.29, 0.45)
      }
      shadow(x, z, 7, 2)
      part(steel, x + 2.53, 1.08, z, 0.098, 2.14, 0.09)
      for (const s of [-1, 1])
        board(
          '駐輪場',
          'BICYCLES',
          x + 2.18,
          2.12,
          z + s * 0.06,
          1.65,
          0.52,
          s === 1 ? 0 : PI,
          '#244f64',
        )
    }
    // Identify street edges, lay-bys and boarding points.
    for (const s of [-1, 1]) {
      const z = s === 1 ? -61 : -137,
        x = s === 1 ? 0 : -31,
        w = s === 1 ? 90 : 36
      part(0xf4efe2, x, -0.035, z, w, 0.15, 0.23)
      part(0xdcc093, x, 0.008, z - s * 0.63, w, 0.009, 0.11)
      part(0xe1d9be, x, -0.001, z + s * 0.84, w, 0.015, 0.11)
      for (let i = 0; i < w; i += 3) {
        part(0xffedc5, x - w * 0.5 + i + 1.1, -0.001, z + s * 5.18, 1.72, 0.015, 0.14)
        part(ink, x - w * 0.5 + i + 0.25, 0.44, z, 0.105, 0.88, 0.105, drum)
        part(0xf4c369, x - w * 0.5 + i + 0.25, 0.72, z, 0.115, 0.16, 0.115, drum)
      }
    }
    for (const [x, z, s] of [
      [-28, -136.85, 1],
      [35, -61.22, -1],
    ]) {
      part(0x274656, x, 3.4, z, 12.4, 0.19, 2.8)
      for (const d of [-1, 1]) {
        part(steel, x + d * 5.85, 1.68, z, 0.13, 3.37, 0.16)
        part(0xfee491, x + d * 2.97, 3.28, z + s * 0.44, 4.7, 0.09, 0.3, bright)
      }
      board('タクシーのりば', 'TAXI', x, 2.93, z + s * 1.16, 3.8, 0.72, s === 1 ? 0 : PI, '#1b5a54')
      for (const d of [-1, 1]) part(steel, x + 1.55 * d, 3.26, z + s * 1.14, 0.08, 0.39, 0.085)
    }
    strip(-35.5, -129.3, 22, true)
    strip(-32, -132.65, 6.7)
    strip(-28, -65.9, 25, true)
    strip(-26, -64, 3.8)
    // A continuous curb outside the closed edges, including the platform ends.
    for (const [x, z, d] of [
      [-49, -129, 16],
      [-45, -68, 14],
      [45, -68, 14],
      [-40, -91.15, 6.3],
      [40, -91.15, 6.3],
      [-40, -104.6, 6.8],
      [40, -104.6, 6.8],
      [-40, -80, 8],
      [-30, -116, 9],
      [40, -116, 9],
    ]) {
      part(0x6b8586, x, 0.51, z, 0.12, 1.02, d)
      part(ink, x, 1.09, z, 0.16, 0.14, d)
      for (let i = 0.21; i < d; i += 2) part(steel, x, 0.61, z - d * 0.5 + i, 0.15, 1.22, 0.1)
    }
    for (const [x, w] of [
      [-10.6, 3.8],
      [5, 19],
      [20.6, 3.8],
    ]) {
      part(steel, x, 0.56, -152, w, 1.12, 0.14)
      part(ink, x, 1.17, -152, w, 0.1, 0.15)
      for (let j = 0; j < w; j += 2.2) part(ink, x - w / 2 + j, 0.65, -152, 0.1, 1.28, 0.17)
      board('ホーム端', 'END OF PLATFORM', x, 0.76, -151.9, 2.49, 0.53, 0, '#6c3242')
    }
    for (const [x, z, w] of [
      [-31, -121, 36],
      [-3, -75, 60],
    ]) {
      part(steel, x, 0.47, z, w, 0.94, 0.15)
      part(ink, x, 1.02, z, w, 0.16, 0.18)
      for (let i = 0; i < w; i += 2.5) part(steel, x - w / 2 + i, 0.57, z, 0.095, 1.14, 0.21)
    }
  }
  return {
    surroundings,
    street,
    tide,
    courts: [
      { x: 56, z: -26, draw: arcade },
      { x: 56, z: 25, draw: garden },
      { x: 46, z: 49, draw: promenade },
      { x: -52, z: 28, draw: arts },
    ],
  }
}
