import * as T from 'three'
import {
  Station,
  links,
  lower,
  lowerShops,
  lowerColumns,
  lowerBenches,
  decks,
  exitDivider,
  outline,
  hall,
  edges,
  platformNames,
  type Shop,
  along,
  fromGate,
  lateral,
  gates,
  pitch,
  planters,
  seats,
  barriers,
  offices,
  shops,
  dividers,
  type Rect,
  type Link,
  escalatorSpeed,
  flight,
  landing,
  flightSteps,
  tread,
  drop,
  run,
  flights,
  floorOffset,
  floorHeight,
  pillars,
  platformColumns,
  machines,
  type Gate,
} from './station'
const { PI, sin, cos, abs } = Math
const navy = 0x112446,
  gold = 0xe8aa45,
  cream = 0xfff1ce,
  tile = 0xd1bba1,
  teal = 0x15464a,
  steel = 0x859098,
  coal = 0x1d2533,
  wood = 0x7b402a
const box = new T.BoxGeometry(),
  ball = new T.SphereGeometry(0.5, 12, 8),
  drum = new T.CylinderGeometry(0.5, 0.5, 1, 20),
  taper = new T.CylinderGeometry(0.1, 0.5, 1, 12)
function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const a = document.createElement('canvas')
  a.width = w
  a.height = h
  draw(a.getContext('2d')!)
  const tex = new T.CanvasTexture(a)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
export function buildStation(scene: T.Scene, sim: Station) {
  scene.background = new T.Color(0xffe7c7)
  scene.fog = new T.FogExp2(0xffeedb, 0.016)
  const ambient = new T.HemisphereLight(0xfff6eb, 0xd5ddff, 2)
  const sun = new T.DirectionalLight(0xffe4c3, 2.05)
  sun.position.set(8, 18, 6)
  scene.add(sun, ambient)
  let layer = new T.Group()
  scene.add(layer)
  const batches = new Map<T.BufferGeometry, { mat: T.Matrix4; col: T.Color }[]>()
  const dummy = new T.Object3D()
  const bright = new T.BoxGeometry()
  function part(
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    geo: T.BufferGeometry = box,
    ry = 0,
    rz = 0,
    rx = 0,
  ) {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(rx, ry, rz, 'YXZ')
    dummy.updateMatrix()
    if (!batches.has(geo)) batches.set(geo, [])
    batches.get(geo)!.push({ mat: dummy.matrix.clone(), col: new T.Color(c) })
  }
  const plane = new T.PlaneGeometry()
  function image(
    tex: T.Texture,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    ry = 0,
    flat = false,
    alpha = false,
  ) {
    const m = new T.Mesh(
      plane,
      new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, transparent: alpha, depthWrite: !alpha }),
    )
    m.position.set(x, y, z)
    m.scale.set(w, h, 1)
    m.rotation.set(flat ? -PI / 2 : 0, ry, 0, 'YXZ')
    layer.add(m)
    return m
  }
  function board(
    text: string,
    en: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    angle = 0,
    color = '#122846',
    light = '#fffce4',
  ) {
    const scale = navigator.maxTouchPoints > 0 ? 2 / 3 : 1
    const tex = canvas(Math.round(768 * scale), Math.round(176 * scale), (c) => {
      c.scale(scale, scale)
      c.fillStyle = color
      c.fillRect(0, 0, 768, 176)
      c.fillStyle = light
      c.fillRect(10, 160, 748, 4)
      c.textAlign = 'center'
      c.font = 'bold 74px "Noto Sans CJK JP",sans-serif'
      c.fillText(text, 384, 92, 718)
      c.font = '500 36px sans-serif'
      c.fillText(en, 384, 141, 716)
    })
    image(tex, x, y, z, w, h, angle).material.side = T.FrontSide
  }
  const shade = canvas(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 10, 64, 64, 64)
    g.addColorStop(0, '#2e1f36aa')
    g.addColorStop(1, '#30254100')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  function shadow(x: number, z: number, w: number, d: number) {
    image(shade, x, 0.022, z, w, d, 0, true, true)
  }
  const pavement = canvas(1024, 1024, (c) => {
    for (let x = 0; x < 8; x++)
      for (let z = 0; z < 8; z++) {
        c.fillStyle = ['#dfd5c5', '#e0d7c9', '#e5dac9', '#e4dbd0'][(x * 7 + z * 13) % 4]
        c.fillRect(x * 128, z * 128, 128, 128)
        c.strokeStyle = '#b7ada3'
        c.lineWidth = 1.5
        c.strokeRect(x * 128, z * 128, 128, 128)
      }
  })
  pavement.wrapS = pavement.wrapT = T.RepeatWrapping
  pavement.repeat.set(0.2, 0.2)
  const floorShape = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z)))
  for (const b of flights.map((l) => l.top)) {
    floorShape.holes.push(
      new T.Path(
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([i, j]) => new T.Vector2(b.x + (i * b.w) / 2, -b.z + (j * b.d) / 2)),
      ),
    )
  }
  const floor = new T.Mesh(
    new T.ShapeGeometry(floorShape),
    new T.MeshBasicMaterial({ map: pavement, side: T.DoubleSide }),
  )
  floor.rotation.x = -PI / 2
  layer.add(floor)
  for (const s of [-1, 1]) {
    part(0x726362, 6.2 * s, 0.005, 0, 0.24, 0.012, 16)
    part(0x726362, 0, 0.005, 8 * s, 12.6, 0.012, 0.24)
  }
  const tactile = canvas(64, 64, (c) => {
    c.fillStyle = '#d99e28'
    c.fillRect(0, 0, 64, 64)
    for (let i = 4; i < 64; i += 13) {
      c.fillStyle = '#ffd05b'
      c.fillRect(i, 1, 8, 62)
      c.fillStyle = '#b27c20'
      c.fillRect(i, 1, 2, 62)
    }
  })
  function strip(x: number, z: number, l: number, across = false) {
    const tex = tactile.clone()
    tex.wrapT = T.RepeatWrapping
    tex.repeat.y = l / 0.4
    image(tex, x, 0.026, z, 0.38, l, across ? PI / 2 : 0, true)
  }
  strip(0, -19.5, 18.4)
  strip(2, -20.76, 4, true)
  strip(-5.38, 0, 20.6)
  strip(5.38, 0, 20.6)
  strip(0, -10.25, 11, true)
  strip(0.5, 10.25, 13, true)
  strip(-5.3, 18.2, 16)
  strip(13, 33.9, 39.6)
  strip(15.5, 16.25, 15, true)
  strip(8, 13.27, 5.98)
  for (const z of [-7.55, 3.65]) {
    strip(-7.12, z, 3.48, true)
    strip(6.85, z, 2.94, true)
    strip(-20, z, 2.94, true)
  }
  strip(-2.23, -17.3, 4.45, true)
  strip(-7.08, 13.75, 3.56, true)
  strip(8.94, 13.75, 1.88, true)
  strip(4.3, 16.25, 7.5, true)
  strip(0.6, 13.25, 6)

  // Amber pools of light from the skylight.
  const glow = canvas(512, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 512, 512)
    g.addColorStop(0, '#fff7ba05')
    g.addColorStop(0.46, '#fff5b155')
    g.addColorStop(1, '#ffeb9400')
    c.fillStyle = g
    c.transform(1, 0, -0.24, 1, 124, 0)
    for (let x = 0; x < 4; x++) for (let z = 0; z < 6; z++) c.fillRect(x * 96, z * 84, 89, 80)
  })
  image(glow, 0, 0.029, 1, 16.8, 24, 0, true, true)
  // Interior walls, glass exits and an approximate silhouette outside.
  for (const b of barriers) {
    const outer = edges.includes(b)
    const rail = b.z === 36.5 || b.z === 37.25 || (b.x === 19 && b.z > 26)
    if (!outer && !rail) part(tile, b.x, 2.45, b.z, b.w, 4.9, b.d)
    else {
      part(rail ? steel : 0x999499, b.x, rail ? 0.6 : 0.36, b.z, b.w, rail ? 1.2 : 0.72, b.d)
      part(coal, b.x, rail ? 1.2 : 3.9, b.z, b.w, 0.1, b.d)
      for (let a = 0; a < Math.max(b.w, b.d); a += 2.5)
        part(
          steel,
          b.w > b.d ? b.x - b.w / 2 + a : b.x,
          rail ? 0.63 : 2,
          b.d > b.w ? b.z - b.d / 2 + a : b.z,
          0.08,
          rail ? 1.25 : 4.5,
          0.08,
        )
    }
  }
  for (let i = 0; i < 70; i++) {
    const t = i * 2.4,
      h = 4 + abs(sin(i * 9)) * 15
    const x = cos(t) * 63,
      z = sin(t) * 59
    part(i % 3 ? 0xb0c0c9 : 0xd8bba1, x, h / 2 - 6, z, 7, h, 6)
    for (let j = 0; j < h; j += 2) part(0x74879a, x, j - 5, z, 7.1, 0.66, 6.1)
  }
  part(0x756d63, 0, -6.6, 0, 160, 0.3, 160)
  // Suspended ceiling and central glazed clerestory.
  for (const s of [-1, 1]) {
    part(0xf1e5d1, 22 * s, 4.9, -1.5, 28, 0.25, 55)
    part(0xefe3cd, 0, 4.9, s === 1 ? 18.25 : -19.75, 16, 0.25, s === 1 ? 15.5 : 18.5)
    part(0xded0bc, 8 * s, 5.38, 0, 0.25, 1.36, 21)
    part(0xf0d6b0, 0, 5.38, 10.5 * s, 16, 1.36, 0.25)
    part(0xfff8ca, 8 * s, 4.73, 0, 0.24, 0.07, 21, bright)
    part(0xfff8ca, 0, 4.73, 10.5 * s, 16, 0.07, 0.24, bright)
    for (const dir of [-1, 1]) {
      const angle = s < 0 ? 0 : PI
      const x = dir * 3.43
      const title = dir < 0 ? '西宮で、ひとやすみ。' : '音楽のまち　西宮'
      part(0x806c5b, x, 5.44, s * 10.35, 5.45, 0.97, 0.13)
      board(
        title,
        dir < 0 ? 'NISHINOMIYA GARDENS' : 'HYOGO   •   PERFORMING ARTS',
        x,
        5.44,
        s * 10.27,
        5.3,
        0.85,
        angle,
        dir < 0 ? '#367278' : '#912c49',
      )
    }
    for (let i = -7; i <= 7; i += 2) {
      part(0xa08e7a, i, 5.4, s * 10.37, 0.035, 1.13, 0.055)
      part(0xd5bd9e, s * 7.91, 5.4, i, 0.12, 1.12, 0.055)
    }
  }
  part(0xfffbec, 0, 7.7, 0, 16, 0.08, 22, bright)
  for (let x = -8; x <= 8; x += 2) part(0x879b9c, x, 7.53, 0, 0.11, 0.17, 22)
  for (const s of [-1, 1]) {
    part(0xe1f5ff, s * 8.15, 6.89, 0, 0.07, 1.74, 21, bright)
    part(0xe1f5ff, 0, 6.89, s * 10.64, 16, 1.74, 0.06, bright)
    for (let x = -8; x <= 8; x += 2) part(0x829697, x, 6.75, s * 10.46, 0.11, 1.5, 0.15)
  }
  for (let z = -10; z <= 10; z += 2) {
    part(0x829697, 0, 7.5, z, 16, 0.13, 0.1)
    for (const s of [-1, 1]) part(0x829697, s * 8, 6.5, z, 0.14, 2, 0.14)
  }
  part(0xe4ddcd, 13, 4.92, 40.5, 12, 0.22, 29)
  for (let x = -32; x <= 36; x += 2)
    for (let z = -23; z <= 54; z += 4) {
      if (
        (abs(x) < 9 && abs(z) < 11) ||
        !hall.some((b) => abs(x - b.x) < b.w / 2 && abs(z - b.z) <= b.d / 2)
      )
        continue
      part(0x948c83, x, 4.75, z, 0.21, 0.06, 3.6)
      part(0xfffbe1, x, 4.7, z, 0.14, 0.04, 3.53, bright)
    }
  const columnTex = canvas(256, 512, (c) => {
    c.fillStyle = '#bca989'
    c.fillRect(0, 0, 256, 512)
    for (let x = 0; x < 16; x++)
      for (let y = 0; y < 15; y++) {
        c.fillStyle = ['#f0dcc7', '#ead4bf', '#eadbc5'][(x + 2 * y) % 3]
        c.fillRect(x * 16, y * 35, 15, 34)
      }
  })
  const columnMat = new T.MeshLambertMaterial({ map: columnTex })
  for (const p of [...pillars, ...platformColumns]) {
    const column = new T.Mesh(drum, columnMat)
    column.position.set(p.x, 2.4, p.z)
    const w = p.z > 20 ? 0.64 : 1
    column.scale.set(w, 4.8, w)
    layer.add(column)
    for (const h of [0.12, 2.8, 4.63]) part(steel, p.x, h, p.z, w + 0.05, 0.13, w + 0.05, drum)
    shadow(p.x, p.z, w * 2.8, w * 2.6)
  }
  function storefront(b: Shop) {
    const side = b.front === 'W' || b.front === 'E'
    const dx = b.front === 'E' ? 1 : b.front === 'W' ? -1 : 0,
      dz = b.front === 'S' ? 1 : b.front === 'N' ? -1 : 0
    const angle = Math.atan2(dx, dz)
    const w = side ? b.d : b.w,
      d = side ? b.w : b.d,
      baseX = b.x + (dx * d) / 2,
      baseZ = b.z + (dz * d) / 2
    function fixture(
      c: number,
      u: number,
      y: number,
      f: number,
      width: number,
      height: number,
      depth: number,
      g: T.BufferGeometry = box,
    ) {
      part(c, baseX + dz * u + dx * f, y, baseZ - dx * u + dz * f, width, height, depth, g, angle)
    }
    const woodColor = parseInt(b.color.slice(1), 16)
    const shelves = ['BOOKS', 'LAWSON', 'COSMETICS'].includes(b.en)
    const cafe = b.en.includes('CAFE') || b.en === 'COFFEE'
    const flower = b.en === 'FLOWERS'
    fixture(woodColor, 0, 2.23, -d / 2 - 0.15, w, 4.46, d - 0.3)
    fixture(0x243136, 0, 1.6, -0.28, w - 0.2, 3.1, 0.07)
    fixture(0xefd5a8, 0, 2.76, -0.225, w - 0.36, 0.085, 0.18, bright)
    for (const s of [-1, 1]) fixture(woodColor, (s * (w - 0.15)) / 2, 1.67, -0.09, 0.15, 3.35, 0.36)
    fixture(0x45312b, 0, 3.44, -0.1, w, 1, 0.35)
    board(b.name, b.en, baseX + dx * 0.09, 3.45, baseZ + dz * 0.09, w - 0.09, 0.87, angle, b.color)
    if (b.en === 'THE SEASON') {
      for (let j = -1; j <= 1; j++) {
        const y = 1.74
        const px = b.x + b.w / 2
        const pz = b.z + j * b.d * 0.25
        part(0xe2cca8, px, y, pz, 0.073, 1.55, 0.35)
        part([0xa53132, 0x4e7976, 0xb0895d][j + 1], px + 0.036, y, pz, 0.035, 1.39, 0.31)
      }
    }
    const slots = Math.max(2, Math.floor(w / 1.3))
    const span = (w - 0.36) / slots
    for (let i = 0; i < slots; i++) {
      const u = span * (i - (slots - 1) / 2)
      fixture(0x6b5040, u - span / 2, 1.56, -0.05, 0.05, 3, 0.11)
      if (i === 0 && slots >= 3) {
        fixture(0x46616a, u, 1.27, -0.13, span - 0.11, 2.45, 0.08)
        fixture(0xbfd0c4, u + 0.32, 0.98, -0.015, 0.035, 0.6, 0.04)
        fixture(0x8facae, u, 2, -0.07, span - 0.17, 0.49, 0.035)
        continue
      }
      fixture(woodColor, u, 0.36, -0.025, span - 0.01, 0.72, 0.36)
      if (flower) {
        for (let k = 0; k < 9; k++) {
          const v = u + Math.sin(k * 3.5) * span * 0.35
          fixture(0x326047, v, 1, -0.02, 0.2, 0.74, 0.26, ball)
          fixture(
            [0xff7c8d, 0xffefba, 0xffb5cf][k % 3],
            v,
            1.44 + sin(k) * 0.18,
            0.025,
            0.25,
            0.24,
            0.25,
            ball,
          )
        }
      } else if (cafe) {
        fixture(0xffe0a1, u, 2.14, -0.14, 0.4, 0.32, 0.28, taper)
        fixture(0x985737, u, 0.86, -0.05, span, 0.095, 0.39)
        for (const s of [-1, 1]) fixture(cream, u + s * 0.2, 1, -0.02, 0.15, 0.2, 0.15, drum)
      } else {
        const count = shelves ? 7 : 4
        for (let row = 0; row < (shelves ? 4 : 3); row++) {
          const y = 0.77 + row * 0.4
          fixture(0xd6b080, u, y, -0.015, span, 0.055, 0.29)
          for (let k = 0; k < count; k++) {
            const itemColor = (
              shelves
                ? [0xc65542, 0xe4cd89, 0xd2e4e0, 0x4a777c, 0xe5a951]
                : [0xf9cd8e, 0xefb06b, 0xfdeecc, 0xd18d61, 0xe7aa53]
            )[(k * 3 + row + i) % 5]
            fixture(
              itemColor,
              u + ((k + 0.5) / count - 0.5) * span * 0.9,
              y + (shelves ? 0.17 : 0.11),
              -0.036,
              (span * 0.84) / count,
              shelves ? 0.31 : 0.19,
              0.2,
              shelves ? box : ball,
            )
          }
          fixture(cream, u, y, 0.14, 0.25, 0.09, 0.016)
        }
      }
    }
    shadow(baseX, baseZ, side ? 1.3 : w, side ? w : 1.3)
  }
  for (const b of shops) storefront(b)
  for (const [i, b] of offices.entries()) {
    part(i === 4 ? tile : steel, b.x, 2.28, b.z, b.w, 4.56, b.d)
    if (i === 3) continue
    const facing = i === 1 || i === 2 ? -1 : i === 4 ? 1 : 0
    const x = b.x + facing * (b.w / 2 + 0.03),
      z = b.z + (facing ? 0 : b.d / 2 + 0.03)
    const w = (facing ? b.d : b.w) - 0.2
    if (i === 4) {
      for (const s of [-1, 1]) part(0x273043, x, 1.21, z + s * 1.15, 0.09, 2.42, 1.35)
    } else {
      part(0x385060, x, 1.78, z, facing ? 0.095 : w, 1.52, facing ? w : 0.095)
      part(cream, x, 1, z, facing ? 0.42 : w, 0.15, facing ? w : 0.42)
      for (const s of [-1, 0, 1])
        part(
          steel,
          x + (facing ? 0 : s * w * 0.35),
          1.79,
          z + (facing ? s * w * 0.35 : 0),
          0.12,
          1.52,
          0.12,
        )
    }
    board(
      ['有人改札', 'ごあんない', '定期券うりば', '', 'お手洗い'][i],
      ['Staff', 'Information', 'Commuter Passes', '', 'Restrooms'][i],
      x + facing * 0.08,
      3.15,
      z + (facing ? 0 : 0.08),
      w,
      0.82,
      (facing * PI) / 2,
    )
  }
  function elevator(b: Rect, dir: number, label: string, en: string) {
    const x = b.x + (dir * b.w) / 2
    part(0x718080, b.x, 2.33, b.z, b.w, 4.66, b.d)
    for (const side of [-1, 1]) {
      part(0xb3c0bf, x, 1.24, b.z + side * 0.47, 0.055, 2.48, 0.91)
      part(0x364652, x + dir * 0.035, 1.54, b.z + side * 0.45, 0.03, 0.82, 0.32)
    }
    part(0x24374e, x, 1.2, b.z + 1.05, 0.09, 0.29, 0.17)
    part(0xffcc4e, x + dir * 0.06, 1.22, b.z + 1.05, 0.03, 0.08, 0.08, bright)
    board('↕ ' + label, en, x + dir * 0.04, 2.96, b.z, 2.65, 0.78, (dir * PI) / 2)
  }
  // A single mesh assembly spans both storeys. The last few metres of the
  // lower flight run below the slab, leaving headroom under the concourse.
  const lineEnglish = {
    outside: 'Southeast Exit',
    1: 'Arrivals only',
    12: 'Kobe-sannomiya',
    34: 'Osaka-umeda',
    67: 'Takarazuka',
  }
  function passage(l: Link) {
    const { lip, foot, dir, top: b, moving } = l
    const z = b.z,
      w = b.d,
      mid = (lip + foot) / 2,
      edge = lip - dir * b.w
    const x = (s: number) => lip - dir * s
    const accent = l.line === 67 ? 0x387e69 : l.line === 1 ? 0x963e41 : 0x304d7b
    const spans = moving
      ? [[0, run]]
      : [
          [0, flight],
          [flight, flight + landing],
          [flight + landing, run],
        ]
    // Full-depth cheeks, a capped guard and two continuous handrails.
    for (const side of [-1, 1]) {
      const wall = z + (side * w) / 2
      part(0xc7baaa, mid, -floorHeight / 2, wall, run, floorHeight, 0.13)
      part(0xd3cabe, b.x, 0.51, wall, b.w, 1.02, 0.15)
      part(steel, b.x, 1.05, wall, b.w, 0.08, 0.19)
      part(accent, b.x, 0.74, wall, b.w, 0.12, 0.16)
      for (const [a, c] of spans) {
        const y1 = -drop(l, a),
          y2 = -drop(l, c)
        const len = Math.hypot(c - a, y1 - y2),
          angle = dir * Math.atan2(y1 - y2, c - a)
        for (const [height, depth, offset, color] of [
          [0.95, 0.079, 0.18, coal],
          [0.71, 0.054, 0.15, steel],
          [0.24, 0.11, 0.08, accent],
        ]) {
          part(
            color,
            x((a + c) / 2),
            (y1 + y2) / 2 + height,
            wall - side * offset,
            len + 0.04,
            depth,
            depth,
            box,
            0,
            angle,
          )
        }
        for (let k = a; k < c; k += 1.14) {
          part(steel, x(k), 0.55 - drop(l, k), wall - side * 0.14, 0.046, 0.8, 0.045)
        }
      }
      part(0xfff0c7, x(run - 1.8), -1.02, wall - side * 0.12, 2.86, 0.1, 0.1, bright)
    }
    part(0xc7baaa, lip, -floorHeight / 2, z, 0.12, floorHeight, w)
    part(0xc7baaa, edge, 0.2, z, 0.14, 1.65, w + 0.12)
    part(steel, edge, 1.05, z, 0.18, 0.08, w + 0.17)
    part(0x847970, edge, -0.53, z, 0.15, 0.15, w)
    if (!moving) {
      part(0xbcb6aa, mid, -floorHeight * 0.75, z, landing, floorHeight / 2, w - 0.1)
      for (const side of [-1, 1])
        part(gold, mid + side * 0.51, -floorHeight / 2 + 0.01, z, 0.22, 0.018, w - 0.16)
    }
    if (moving) {
      for (const end of [false, true]) {
        const mul = end ? -dir : dir,
          y = end ? -floorHeight : 0,
          xx = end ? foot : lip
        part(steel, xx, y - 0.04, z, 0.46, 0.08, w - 0.1)
        for (let j = -5; j <= 5; j++) part(0x4f5861, xx, y + 0.006, z + j * 0.16, 0.42, 0.012, 0.06)
        part(gold, xx - mul * 0.19, y + 0.013, z, 0.055, 0.022, w - 0.11)
      }
    } else {
      for (let i = 0; i < flightSteps * 2; i++) {
        const s = (i + 0.5) * tread + (i >= flightSteps ? landing : 0)
        const y = -drop(l, s)
        part(0xa39b8e, x(s), (y - floorHeight) / 2, z, tread + 0.002, floorHeight + y, w - 0.12)
        part(0xd2cbbe, x(s), y - 0.023, z, tread, 0.046, w - 0.12)
        part(
          i % flightSteps === 0 || i % flightSteps === flightSteps - 1 ? 0xffc548 : 0x514e4a,
          x(s + tread * 0.32),
          y + 0.003,
          z,
          0.045,
          0.009,
          w - 0.15,
        )
      }
    }
    for (const end of [false, true]) {
      const xx = end ? foot : lip,
        yy = end ? -floorHeight : 0,
        sign = end ? -dir : dir
      const blocked = moving && end !== (l.kind === 'up')
      const restriction = l.kind === 'up' ? '上り専用' : '下り専用'
      part(0xedb53b, xx + sign * 0.32, yy + 0.029, z, 0.44, 0.025, w)
      part(coal, xx, yy + 3.17, z, 0.13, 0.79, w + 0.62)
      part(accent, xx, yy + 2.74, z, 0.14, 0.07, w + 0.62)
      for (const side of [-1, 1]) part(steel, xx, yy + 4.07, z + side * (w / 2 - 0.21), 0.06, 1.4, 0.06)
      board(
        blocked
          ? '進入禁止　' + restriction
          : end
            ? l.line === 'outside'
              ? '↑ 2F　東改札口'
              : '↑ 2F　改札口'
            : '↓ ' + platformNames[l.line],
        l.code +
          '   ' +
          (blocked ? (end ? 'Down only' : 'Up only') : end ? 'Concourse & Gates' : lineEnglish[l.line]),
        xx + sign * 0.082,
        yy + 3.17,
        z,
        w + 0.58,
        0.76,
        (sign * PI) / 2,
        blocked ? '#92392e' : '#112746',
      )
      if (moving)
        for (const side of [-1, 1])
          part(
            blocked ? 0xdf4035 : 0x32dc9f,
            xx + sign * 0.05,
            yy + 0.84,
            z + side * (w / 2 - 0.11),
            0.12,
            0.15,
            0.115,
            bright,
          )
    }
    if (!moving) {
      // The fascia faces passengers on the landing before they reach the platform.
      board(
        '↓ ' + platformNames[l.line],
        lineEnglish[l.line],
        edge + dir * 0.093,
        -0.16,
        z,
        w - 0.1,
        0.54,
        (dir * PI) / 2,
      )
      part(0xfff4ce, edge + dir * 0.1, -0.5, z, 0.09, 0.075, w - 0.3, bright)
      for (const side of [-1, 1]) {
        const surface = z + side * (w / 2 - 0.074)
        for (const [a, c] of spans) {
          const y1 = -drop(l, a),
            y2 = -drop(l, c)
          part(
            0x9c8f80,
            x((a + c) / 2),
            1.23 + (y1 + y2) / 2,
            surface,
            Math.hypot(c - a, y1 - y2),
            0.046,
            0.03,
            box,
            0,
            dir * Math.atan2(y1 - y2, c - a),
          )
        }
        for (let j = 1; j < 10; j++) {
          const low = -drop(l, j) + 1.27
          part(0xae9e8c, x(j), low / 2 + 0.48, surface, 0.018, Math.abs(0.96 - low), 0.012)
        }
      }
    }
    // Wayfinding on the outside of the stairwell, visible from the platform.
    for (const side of [-1, 1]) {
      const face = z + side * (w / 2 + 0.078)
      part(accent, mid, -floorHeight + 1.32, face, run, 0.19, 0.04)
      board(
        '西宮北口　HK 08',
        'Nishinomiya-kitaguchi',
        mid,
        -floorHeight + 2.13,
        face + side * 0.024,
        3.65,
        0.78,
        side > 0 ? 0 : PI,
        '#f4eee0',
        '#142f4f',
      )
    }
  }
  for (const l of links) if (l.lift) elevator(l.top, l.dir, platformNames[l.line], lineEnglish[l.line])
  for (const b of dividers) {
    part(steel, b.x, 0.6, b.z, b.w, 1.2, b.d)
    part(navy, b.x, 1.23, b.z, b.w, 0.08, b.d)
  }
  const arrow = canvas(192, 192, (c) => {
    c.fillStyle = '#114e5c'
    c.beginPath()
    c.arc(96, 96, 94, 0, PI * 2)
    c.fill()
    c.fillStyle = '#fff9df'
    c.beginPath()
    c.moveTo(96, 29)
    c.lineTo(151, 89)
    c.lineTo(116, 89)
    c.lineTo(116, 157)
    c.lineTo(76, 157)
    c.lineTo(76, 89)
    c.lineTo(41, 89)
    c.fill()
  })
  const count = gates.reduce((n, g) => n + g.lanes * 2, 0)
  const arrows = new T.InstancedMesh(
    plane,
    new T.MeshBasicMaterial({ map: arrow, alphaTest: 0.5 }),
    count,
  )
  const leaves = new T.InstancedMesh(box, new T.MeshLambertMaterial({ color: 0x273343 }), count)
  leaves.instanceMatrix.setUsage(T.DynamicDrawUsage)
  leaves.frustumCulled = false
  layer.add(arrows, leaves)
  let arrowIndex = 0
  const flaps: { length: number; g: Gate; index: number; s: number }[] = []
  for (const [idx, g] of gates.entries()) {
    const horiz = g.axis === 'x'
    function gatePart(
      c: number,
      s: number,
      y: number,
      f: number,
      w: number,
      h: number,
      d: number,
      geo = box,
    ) {
      const p = along(g, s, f)
      part(c, p.x, y, p.z, horiz ? d : w, h, horiz ? w : d, geo)
    }
    for (let j = 0; j <= g.lanes; j++) {
      const s = (j - g.lanes / 2) * pitch
      gatePart(steel, s, 0.5, 0, 0.38, 1, 1.8)
      gatePart(coal, s, 1, 0, 0.4, 0.12, 1.85)
      for (const k of [-1, 1]) {
        gatePart(0x343a59, s, 0.55, k * 0.9, 0.24, 0.85, 0.045)
        gatePart(0x6df7b6, s, 0.86, k * 0.93, 0.16, 0.1, 0.028, bright)
        gatePart(0x3868df, s, 0.46, k * 0.93, 0.053, 0.62, 0.024, bright)
        gatePart(0xa9b6bf, s, 0.115, k * 0.928, 0.26, 0.054, 0.02)
        gatePart(0x141d32, s, 1.09, k * 0.16, 0.266, 0.18, 0.12)
        gatePart(0x48e698, s, 1.1, k * 0.227, 0.18, 0.056, 0.016, bright)
        gatePart(0x3cc2ff, s, 1.08, k * 0.65, 0.22, 0.05, 0.24, bright)
      }
      if (j === g.lanes) continue
      for (const k of [-1, 1]) {
        flaps.push({ length: 0.58, g, index: s + pitch / 2, s: k })
      }
    }
    for (const k of [-1, 1]) {
      const a = horiz ? (k * PI) / 2 : k * g.sign > 0 ? 0 : PI
      const p = along(g, 0, k * 0.12)
      board(g.name + '　↑', g.en + ' Gate', p.x, 3.22, p.z, 4, 0.94, a, '#ffcc4b', '#23252a')
    }
    for (const s of [-1, 1]) gatePart(coal, s * 1.7, 4.2, 0, 0.06, 1.23, 0.06)
    const p = machines[idx]
    part(steel, p.x, 1, p.z, 0.87, 2, 0.68)
    part(navy, p.x, 1.46, p.z, 0.89, 0.64, 0.7)
    part(0x95dbea, p.x, 1.4, p.z, 0.7, 0.45, 0.73, bright)
    part(coal, p.x, 1.07, p.z, 0.84, 0.13, 0.75)
    part(0x93cc5c, p.x, 1.9, p.z, 0.87, 0.06, 0.71, bright)

    for (let j = 0; j < g.lanes; j++)
      for (const k of [-1, 1]) {
        const q = along(g, (j + 0.5 - g.lanes / 2) * pitch, k * 1.54)
        dummy.position.set(q.x, 0.036, q.z)
        dummy.scale.set(0.46, 0.46, 1)
        dummy.rotation.set(-PI / 2, horiz ? (k * PI) / 2 : k * g.sign > 0 ? 0 : PI, 0, 'YXZ')
        dummy.updateMatrix()
        arrows.setMatrixAt(arrowIndex++, dummy.matrix)
      }
  }
  board('↑ 5　今津方面', 'Imazu', 13, 3.48, 24, 4, 0.92, PI)
  board('↑ 中央コンコース', 'Concourse', 13, 3.48, 24.08, 4, 0.92)
  for (const s of [-1, 1]) {
    part(coal, 13 + s * 1.7, 4.32, 24, 0.053, 1, 0.053)
    strip(13 + s * 3.21, 37, 21)
    for (let k = 0; k < 10; k++) {
      part(0xf0e0cb, 13 + s * 4.02, 0.66, 27.6 + k * 2.1, 0.28, 0.92, 1.92)
      part(0x673042, 13 + s * 4.02, 0.93, 27.6 + k * 2.1, 0.32, 0.13, 1.94)
    }
  }
  board('5　西宮北口　HK 08', 'Nishinomiya-kitaguchi', 17, 3.25, 32, 4.2, 1, -PI / 2)
  // Wood benches and evergreen beds frame the central clock.
  for (const b of planters) {
    part(wood, b.x, 0.47, b.z, b.w, 0.94, b.d)
    for (let j = 0; j < 3; j++)
      part(
        j === 2 ? 0xb27a47 : 0x583127,
        b.x,
        [0.055, 0.19, 0.904][j],
        b.z,
        b.w + 0.028,
        j === 2 ? 0.071 : 0.032,
        b.d + 0.028,
      )
    for (let dx = -b.w / 2 + 0.16; dx < b.w / 2; dx += 0.32)
      part(0x653420, b.x + dx, 0.54, b.z, 0.014, 0.71, b.d + 0.007)
    shadow(b.x, b.z, b.w + 2, b.d + 1.5)
    for (let i = 0; i < 56; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i / 56)
      const x = b.x + cos(a) * r * b.w * 0.5,
        z = b.z + sin(a) * r * b.d * 0.5
      part(
        [0x276049, 0x528049, 0x82a447][i % 3],
        x,
        1.03,
        z,
        0.46,
        0.3 + abs(cos(a)) * 0.4,
        0.44,
        ball,
        0,
        a,
      )
      if (i % 3 === 0) part(i % 2 ? 0xf99bba : 0xffdfa6, x, 1.32, z, 0.16, 0.16, 0.16, ball)
    }
  }
  for (const p of seats) {
    for (let j = -2; j <= 2; j++) part(wood, p.x, 0.46, p.z + j * 0.14, 2, 0.12, 0.13)
    for (const s of [-1, 1]) part(coal, p.x + s * 0.8, 0.23, p.z, 0.13, 0.47, 0.51)
    const z = p.z - Math.sign(p.z) * 0.56
    part(wood, p.x, 1.4, z, 0.08, 2.8, 0.08, drum)
    part(0xfffae6, p.x, 2.86, z, 3.5, 0.63, 3.5, taper)
    part(0xdbc3a1, p.x, 2.54, z, 3.5, 0.075, 3.5, drum)
    part(gold, p.x, 3.23, z, 0.12, 0.17, 0.12, ball)
    shadow(p.x, p.z, 3, 1.8)
  }
  part(wood, 0, 0.45, 0, 2, 0.9, 2, drum)
  part(teal, 0, 2, 0, 0.38, 4, 0.38, drum)
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6
    part(i % 3 ? 0x34706c : gold, 0.194 * sin(a), 2.09, 0.194 * cos(a), 0.022, 1.86, 0.022, drum)
  }
  for (const y of [1.48, 2.91, 3.04]) part(gold, 0, y, 0, 0.485, 0.047, 0.485, drum)
  for (const s of [-1, 1]) {
    for (const d of [-1, 1]) part(gold, s * 0.63, 3.84, d * 0.63, 0.04, 1.3, 0.04, drum)
  }
  part(teal, 0, 3.84, 0, 1.27, 1.33, 1.27)
  for (const y of [1, 1.15, 3.13, 4.53, 5.27, 5.94])
    part(gold, 0, y, 0, y < 2 ? 0.61 : 1.9, 0.1, y < 2 ? 0.61 : 1.9, drum)
  let clockMinute = -1
  const clock = canvas(512, 512, () => {})
  function setClock() {
    const minute = (Math.floor(Date.now() / 60000) + 9 * 60) % 720
    if (minute === clockMinute) return
    clockMinute = minute
    const c = (clock.image as HTMLCanvasElement).getContext('2d')!
    c.save()
    c.fillStyle = '#153936'
    c.fillRect(0, 0, 512, 512)
    c.beginPath()
    c.arc(256, 256, 245, 0, 2 * PI)
    c.fillStyle = '#fffad6'
    c.fill()
    c.lineWidth = 14
    c.strokeStyle = '#d5a34b'
    c.stroke()
    c.translate(256, 256)
    c.strokeStyle = '#183939'
    for (let i = 0; i < 60; i++) {
      c.lineWidth = i % 5 ? 3 : 12
      c.beginPath()
      c.moveTo(0, -220)
      c.lineTo(0, i % 5 ? -210 : -188)
      c.stroke()
      c.rotate(PI / 30)
    }
    c.fillStyle = '#326058'
    c.font = 'bold 22px serif'
    c.textAlign = 'center'
    c.fillText('CARILLON', 0, 87)
    c.lineCap = 'round'
    for (const [angle, r, w] of [
      [(minute * PI) / 360, 123, 19],
      [(minute * PI) / 30, 172, 13],
    ]) {
      c.lineWidth = w
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(r * sin(angle), -r * cos(angle))
      c.stroke()
    }
    c.fillStyle = '#a72940'
    c.beginPath()
    c.arc(0, 0, 14, 0, PI * 2)
    c.fill()
    c.restore()
    clock.needsUpdate = true
  }
  setClock()
  for (let i = 0; i < 4; i++)
    image(clock, sin((i * PI) / 2) * 0.644, 3.84, cos((i * PI) / 2) * 0.644, 1.3, 1.3, (i * PI) / 2)
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4,
        x = sin(a) * 0.72,
        z = cos(a) * 0.72,
        y = 4.9 + j * 0.69
      part(teal, x, y, z, 0.06, 0.74, 0.06, drum)
      const bx = sin(a + 0.39) * 0.69,
        bz = cos(a + 0.39) * 0.69
      part(0xc18842, bx, y, bz, 0.41, 0.46, 0.41, taper)
      part(0xffc062, bx, y - 0.204, bz, 0.448, 0.057, 0.448, drum)
      part(gold, bx, y - 0.25, bz, 0.13, 0.14, 0.13, ball)
    }
  part(teal, 0, 6.22, 0, 2, 0.6, 2, taper)
  part(gold, 0, 6.62, 0, 0.21, 0.27, 0.21, ball)
  function finishBatches() {
    for (const [geom, list] of batches) {
      const m = new T.InstancedMesh(
        geom,
        geom === bright ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial({ flatShading: true }),
        list.length,
      )
      list.forEach(({ mat, col }, i) => {
        m.setMatrixAt(i, mat)
        m.setColorAt(i, col)
      })
      layer.add(m)
    }
    batches.clear()
  }
  function train(x: number, z: number, across: boolean, coaches: number) {
    const place = (
      c: number,
      side: number,
      y: number,
      s: number,
      w: number,
      h: number,
      d: number,
      geom = box,
    ) =>
      part(
        c,
        x + (across ? s : side),
        y,
        z + (across ? side : s),
        across ? d : w,
        h,
        across ? w : d,
        geom,
      )
    for (let i = 0; i < coaches; i++) {
      const along = i * 13.1
      place(0x302934, 0, 0.04, along, 2.9, 0.38, 12.9)
      place(0x661b36, 0, 1.4, along, 3.13, 2.85, 12.93)
      place(0xefe4c8, 0, 2.97, along, 3.15, 0.34, 12.91)
      place(0x948679, 0, 3.22, along, 2.55, 0.24, 9.86)
      for (let k = -5; k <= 5; k++)
        for (const sign of [-1, 1]) {
          const s = along + k * 1.118
          if (k % 4 === 0) {
            place(0x492236, sign * 1.574, 1.36, s, 0.019, 2.53, 1.086)
            for (const d of [-1, 1]) {
              place(0x862a45, sign * 1.594, 1.4, s + d * 0.262, 0.025, 2.43, 0.49)
              place(0x26384d, sign * 1.61, 1.72, s + d * 0.262, 0.024, 0.98, 0.34)
            }
          } else {
            place(cream, sign * 1.57, 1.75, s, 0.03, 1.1, 1.028)
            place(0x344254, sign * 1.603, 1.75, s, 0.04, 1.04, 0.974)
            place(0x9caea8, sign * 1.63, 1.92, s, 0.012, 0.59, 0.925)
          }
        }
      if (i === 0) {
        for (const d of [-1, 0, 1]) {
          place(0x2f3f4c, d * 0.91, 1.81, -6.49, 0.8, 1.04, 0.06)
          if (d) place(0xfff3ae, d * 1.13, 0.73, -6.52, 0.26, 0.18, 0.06, bright)
        }
        place(coal, 0, 2.59, -6.485, 1.06, 0.32, 0.05)
      }
    }
  }
  train(21.1, 33.1, false, 2)
  finishBatches()
  const upper = layer
  layer = new T.Group()
  scene.add(layer)
  for (const l of flights) passage(l)
  finishBatches()
  // Move a whole bank of repeating treads in one draw call. When its offset
  // wraps by one tread the fixed plates at the two ends hide the seam.
  const beltPitch = run / (flightSteps * 2)
  const belts = flights
    .filter((l) => l.moving)
    .map((l) => {
      layer = new T.Group()
      scene.add(layer)
      for (let i = 0; i < flightSteps * 2; i++) {
        const s = (i + 0.5) * beltPitch,
          x = l.lip - s * l.dir,
          y = -drop(l, s)
        part(0x545b65, x, y - 0.16, l.top.z, beltPitch, 0.32, l.top.d - 0.1)
        part(0x879192, x, y - 0.014, l.top.z, beltPitch, 0.028, l.top.d - 0.1)
        part(0xffc548, x - l.dir * beltPitch * 0.36, y + 0.004, l.top.z, 0.032, 0.01, l.top.d - 0.14)
      }
      finishBatches()
      return { l, mesh: layer }
    })
  layer = new T.Group()
  scene.add(layer)
  const ground = layer
  ground.position.set(0, -floorHeight, floorOffset)
  // Two east-west island platforms and the separate northbound bay.
  const grey = canvas(256, 256, (c) => {
    c.fillStyle = '#969694'
    c.fillRect(0, 0, 256, 256)
    for (let a = 0; a < 4; a++)
      for (let b = 0; b < 4; b++) {
        c.fillStyle = ['#b3b2ae', '#b7b6af', '#b0afac'][(a + b * 2) % 3]
        c.fillRect(a * 64, b * 64, 63, 63)
      }
  })
  grey.wrapS = grey.wrapT = T.RepeatWrapping
  for (const [i, b] of decks.entries()) {
    const z = i === 3 ? b.z - 0.75 : b.z
    const depth = i === 3 ? b.d - 1.5 : b.d
    const surface = grey.clone()
    surface.repeat.set(b.w / 3, depth / 3)
    image(surface, b.x, 0, z, b.w, depth, 0, true)
    part(steel, b.x, -0.53, z, b.w, 1.05, depth)
    // Split the roof slab and the lighting grid around each opening.
    const holes = flights
      .filter((l) => Math.abs(l.base.z - z) < depth / 2 && Math.abs(l.top.x - b.x) < b.w / 2)
      .sort((a, b) => a.top.x - b.top.x)
    let left = b.x - b.w / 2 - 0.5
    function slab(x: number, right: number, lo = z - depth / 2 - 0.1, hi = z + depth / 2 + 0.1) {
      if (right > x && hi > lo)
        part(0x93897d, (x + right) / 2, 4.85, (lo + hi) / 2, right - x, 0.25, hi - lo)
    }
    for (const l of holes) {
      const a = l.top.x - l.top.w / 2,
        c = a + l.top.w,
        y = l.base.z
      slab(left, a)
      slab(a, c, undefined, y - l.top.d / 2)
      slab(a, c, y + l.top.d / 2)
      left = c
    }
    slab(left, b.x + b.w / 2 + 0.5)
    const across = i !== 3
    const length = across ? b.w : depth
    const width = across ? depth : b.w
    for (let s = -length / 2 + 0.3; s < length / 2; s += 3.4) {
      if (holes.some((l) => Math.abs(b.x + s - l.top.x) < l.top.w / 2 + 0.16)) continue
      part(
        0x716f69,
        b.x + (across ? s : 0),
        4.48,
        z + (across ? 0 : s),
        across ? 0.18 : width,
        0.44,
        across ? width : 0.18,
      )
      for (const sign of [-1, 1]) {
        const offset = sign * (width / 2 - 1.7)
        if (
          holes.some(
            (l) =>
              Math.abs(b.x + s - l.top.x) < l.top.w / 2 + 1.6 &&
              Math.abs(z + offset - l.base.z) < l.top.d / 2 + 0.14,
          )
        )
          continue
        part(
          0xfff8df,
          b.x + (across ? s : offset),
          4.18,
          z + (across ? offset : s),
          across ? 3.12 : 0.16,
          0.068,
          across ? 0.16 : 3.12,
          bright,
        )
      }
    }
    for (const side of [-1, 1]) {
      if (i === 2 || i === 5 || (i === 4 && side === 1)) continue
      const offset = side * (width / 2 - 1.15)
      if (i === 4) {
        for (const [lo, hi] of [
          [-40, -37.2],
          [-27, -19.3],
          [-9.1, 10],
          [20.2, 26.8],
        ])
          strip((lo + hi) / 2, z + offset, hi - lo, true)
      } else strip(b.x + (across ? 0 : offset), z + (across ? offset : 0), length, across)
      for (let s = -length / 2 + 0.9; s < length / 2; s += 2.05) {
        const x = b.x + (across ? s : side * (width / 2 - 0.25))
        const depthZ = z + (across ? side * (width / 2 - 0.25) : s)
        part(0xefebe1, x, 0.54, depthZ, across ? 1.96 : 0.26, 1.08, across ? 0.26 : 1.96)
        part(0x5a4656, x, 0.89, depthZ, across ? 1.96 : 0.28, 0.23, across ? 0.28 : 1.96)
        part(0x94604a, x, 0.28, depthZ, across ? 1.96 : 0.27, 0.084, across ? 0.27 : 1.96)
      }
    }
  }
  for (const z of [-110, -98, -86]) {
    part(0x4d4748, 0, -0.88, z, 85, 0.12, 3.94)
    for (const s of [-1, 1]) part(steel, 0, -0.74, z + s * 0.78, 84, 0.22, 0.128)
    for (let x = -40; x <= 40; x += 1) part(wood, x, -0.85, z, 0.21, 0.13, 2.45)
    part(0x928478, 0, 4.98, z === -110 ? -109.8 : z, 84, 0.28, z === -110 ? 3.55 : 4.1)
  }
  for (const s of [-1, 1]) {
    const x = 5 + s * 11.6
    part(0x5a524a, x, -0.88, -136, 4, 0.15, 34)
    for (const k of [-1, 1]) part(steel, x + 0.76 * k, -0.75, -136, 0.13, 0.19, 33.6)
    part(0x847466, x + 3 * s, 0.21, -135, 2, 0.66, 33)
    part(0x94928a, x + 3 * s, 4.5, -135, 6, 0.23, 33)
    for (let k = -149; k < -120; k += 4) part(steel, x + 3 * s, 2.15, k, 0.17, 4.5, 0.19)
  }
  train(-25, -86, true, 4)
  train(-15, -110, true, 4)
  train(-6.6, -144, false, 2)
  // Boundary railings enclose the arrival platform, and separate the
  // northbound bay from the Kobe Line tracks to its south.
  for (const [x, z, width] of [
    [-6.5, -76.1, 67],
    [5, -111.58, 70],
  ]) {
    part(steel, x, 0.55, z, width, 1.1, 0.16)
    part(navy, x, 1.14, z, width, 0.085, 0.2)
    for (let j = 0; j < width; j += 2) part(0x646568, x - width / 2 + j, 0.55, z, 0.086, 1.1, 0.24)
  }
  // The southeast exit lies outside the fare gates, alongside the arrival platform.
  part(tile, exitDivider.x, 2.4, exitDivider.z, exitDivider.w, 4.8, exitDivider.d)
  part(tile, 36, 2.4, -83.95, 18, 4.8, 0.14)
  part(navy, 36, 1.28, -83.84, 18, 0.15, 0.12)
  for (let i = 0; i < 7; i++) {
    const x = 28.5 + 2.5 * i
    part(steel, x, 2.25, -73, 0.12, 4.5, 0.12)
    part(0x7d999d, x, 0.51, -73, 2.45, 1.02, 0.13)
    part(coal, x, 1.04, -73, 2.5, 0.08, 0.17)
  }
  for (let i = 0; i < 4; i++) {
    const z = -82.5 + 2.7 * i
    part(steel, 45, 2.25, z, 0.16, 4.5, 0.15)
    part(0x7d999d, 45, 0.53, z, 0.16, 1.06, 2.72)
  }
  part(0xe5c190, 45, 3.4, -78.5, 0.2, 1.08, 11)
  board(
    '南東口　西宮北口駅',
    'Southeast Exit    HK 08',
    44.86,
    3.4,
    -78.5,
    4.76,
    0.91,
    -PI / 2,
    '#ffcc4b',
    '#23252a',
  )
  board('↑ 東改札口　2F', 'East Gate', 36, 2.25, -83.8, 4.15, 0.94)
  strip(39, -78, 8.25)
  strip(38.45, -81.95, 1.1, true)
  strip(36, -73.9, 6, true)
  for (const b of lowerShops) storefront(b)
  for (const b of lowerBenches) {
    for (let j = -1; j <= 1; j++) {
      for (const sign of [-1, 1]) {
        part(0x3e777e, b.x + j, 0.48, b.z + sign * 0.23, 0.88, 0.15, 0.46)
        part(steel, b.x + j, 0.22, b.z + sign * 0.22, 0.1, 0.42, 0.12)
      }
      part(0x2d6067, b.x + j, 0.72, b.z, 0.86, 0.76, 0.11)
    }
    shadow(b.x, b.z, b.w + 1, 2.3)
  }
  for (const p of lowerColumns) {
    part(0xbebcad, p.x, 2.22, p.z, 0.59, 4.48, 0.59)
    part(0x535753, p.x, 0.27, p.z, 0.66, 0.54, 0.66)
    part(navy, p.x, 2.68, p.z, 0.63, 0.45, 0.63)
    part(0xffbc4a, p.x, 2.42, p.z, 0.63, 0.045, 0.63)
  }
  for (const l of links)
    if (l.lift) {
      elevator(l.base, -l.dir, '2F　中央コンコース', 'Concourse & Gates')
      const rear = l.lip + l.dir * 0.05
      part(navy, rear, 1.11, l.base.z, 0.06, 0.25, l.base.d)
      const numbers = l.line === 12 ? '← 1　　　　2 →' : l.line === 34 ? '← 3　　　　4 →' : '← 6・7'
      board(
        numbers,
        lineEnglish[l.line],
        rear + l.dir * 0.06,
        1.88,
        l.base.z,
        2.35,
        0.62,
        (l.dir * PI) / 2,
      )
    }
  for (const [z, n1, n2, place, en] of [
    [-80, '1', '1', '降車専用', 'Arrivals only'],
    [-92, '1', '2', '神戸三宮・新開地', 'Kobe-sannomiya'],
    [-104, '3', '4', '大阪梅田', 'Osaka-umeda'],
  ] as const) {
    for (const x of z === -80 ? [-21.6, 0, 23] : [-21.6, 0, 26, 33]) {
      for (const s of [-1, 1]) {
        const yaw = (s * PI) / 2
        board(
          z === -80
            ? '1　降車専用'
            : (s > 0 ? n1 : n2) + '   ' + place + '  方面   ' + (s > 0 ? n2 : n1),
          en,
          x + s * 0.1,
          3.33,
          z,
          4.76,
          0.88,
          yaw,
        )
        for (const d of [-1, 1]) part(steel, x, 4.12, z + d * 1.92, 0.055, 1.19, 0.055)
      }
    }
    if (z !== -80) {
      const x = 38
      part(steel, x, 1.14, z, 0.16, 2.27, 3.5)
      board(
        '西宮北口　HK 08',
        'Nishinomiya-kitaguchi',
        x - Math.sign(x) * 0.13,
        1.64,
        z,
        3.36,
        0.87,
        (-Math.sign(x) * PI) / 2,
      )
    }
  }
  for (const x of [0, 10]) {
    for (const s of [-1, 1])
      board(
        (x ? '6' : '7') + '　宝塚方面',
        'Takarazuka',
        x,
        3.33,
        -122 + s * 0.06,
        3.8,
        0.88,
        s === 1 ? 0 : PI,
      )
    for (const side of [-1, 1]) part(coal, x + side * 1.55, 4.17, -122, 0.035, 1.09, 0.035)
  }
  for (let k = 0; k < 25; k++) {
    const h = 5 + 7 * abs(cos(k))
    part(0xd0bcaa, k * 4 - 48, h / 2 - 4, -62, 4, h, 4)
    part(0xb0c3d0, 50, h / 2 - 3, -154 + k * 1.55, 4, h, 4)
  }
  finishBatches()
  const shadowMat = new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false })
  return {
    shadow() {
      const m = new T.Mesh(plane, shadowMat)
      m.rotation.x = -PI / 2
      m.scale.set(1.12, 0.68, 1)
      return m
    },
    update(dt: number) {
      // The lower platforms are visible through the wells before the player steps in.
      const p = sim.player
      for (const { l, mesh } of belts) {
        const s =
          (((sim.time * escalatorSpeed) % beltPitch) - beltPitch / 2) * (l.kind === 'up' ? -1 : 1)
        mesh.position.set(-s * l.dir, (-s * floorHeight) / run, 0)
      }
      ground.visible =
        lower(p) || !!p.stair || flights.some((l) => abs(p.x - l.lip) < 7 && abs(p.z - l.top.z) < 4.4)
      upper.visible =
        !lower(sim.player) ||
        flights.some((l) => abs(sim.player.x - l.foot) < 4.5 && abs(sim.player.z - l.base.z) < 2.4)
      if (!upper.visible) return
      setClock()
      const people = [sim.player, sim.staff, sim.officer]
      for (const [i, flap] of flaps.entries()) {
        const { g, index, s } = flap
        const pass = people.some(
          (p) => p && abs(fromGate(g, p)) < 2.2 && abs(lateral(g, p) - index) < pitch / 2,
        )
        const length = T.MathUtils.damp(flap.length, pass ? 0.012 : 0.58, 20, dt)
        flap.length = length
        const p = along(g, index + s * (0.58 - length * 0.5))
        dummy.rotation.set(0, 0, 0)
        dummy.position.set(p.x, 0.63, p.z)
        dummy.scale.set(g.axis === 'x' ? 0.1 : length, 0.45, g.axis === 'x' ? length : 0.1)
        dummy.updateMatrix()
        leaves.setMatrixAt(i, dummy.matrix)
      }
      leaves.instanceMatrix.needsUpdate = true
    },
  }
}
