import * as T from 'three'
import {
  Station,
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
  stairs,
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
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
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
    scene.add(m)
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
    const tex = canvas(768, 176, (c) => {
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
    image(tex, x, y, z, w, h, angle)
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
  pavement.repeat.set(8, 11)
  image(pavement, 1, 0, 0, 40, 54, 0, true)
  const more = pavement.clone()
  more.repeat.set(2.4, 5.8)
  image(more, 9, 0, 41, 12, 28, 0, true)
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
  strip(0, -17.7, 15)
  strip(-5.38, 0, 20.6)
  strip(5.38, 0, 20.6)
  strip(0, -10.25, 11, true)
  strip(0.5, 10.25, 13, true)
  strip(-5.3, 18.2, 16)
  strip(9, 32, 43)
  strip(14.4, 13.7, 11, true)
  strip(11, 13.7, 4, true)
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
  image(glow, 1, 0.029, 1, 17, 24, 0, true, true)
  // Interior walls, glass exits and an approximate silhouette outside.
  for (const b of barriers) {
    const outer = abs(b.z) === 27 || b.z === 55 || b.x === 21 || b.x === -19
    const rail = b.z === 34 || (b.x === 15 && b.z === 37)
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
    const x = cos(t) * 47,
      z = sin(t) * 59
    part(i % 3 ? 0xb0c0c9 : 0xd8bba1, x, h / 2 - 6, z, 7, h, 6)
    for (let j = 0; j < h; j += 2) part(0x74879a, x, j - 5, z, 7.1, 0.66, 6.1)
  }
  part(0xbcb7a5, 0, -5, 0, 160, 0.3, 160)
  // Suspended ceiling and central glazed clerestory.
  for (const s of [-1, 1]) {
    part(0xf1e5d1, 14 * s, 4.9, 0, 12, 0.25, 55)
    part(0xefe3cd, 0, 4.9, 19 * s, 16, 0.25, 17)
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
  part(0xe4ddcd, 9, 4.92, 41, 12, 0.22, 28)
  for (let x = -18; x <= 20; x += 2)
    for (let z = -25; z <= 54; z += 4) {
      if ((abs(x) < 9 && abs(z) < 11) || (z > 27 && (x < 4 || x > 14))) continue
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
    scene.add(column)
    for (const h of [0.12, 2.8, 4.63]) part(steel, p.x, h, p.z, w + 0.05, 0.13, w + 0.05, drum)
    shadow(p.x, p.z, w * 2.8, w * 2.6)
  }
  for (const [i, b] of shops.entries()) {
    const sign = Math.sign(b.x),
      x = b.x - (sign * b.w) / 2
    part(wood, b.x, 2.2, b.z, b.w, 4.4, b.d)
    part(0x494d55, x, 1.6, b.z, 0.15, 3, b.d - 0.25)
    part(0xffecae, x - sign * 0.09, 3.5, b.z, 0.25, 0.9, b.d - 0.24, bright)
    board(
      ['書店', '珈琲店', '洋菓子', '点心', '売店', 'ベーカリー'][i],
      ['BOOKS', 'COFFEE', 'PATISSERIE', 'TAKE OUT', 'KIOSK', 'BAKERY'][i],
      x - sign * 0.23,
      3.48,
      b.z,
      4.5,
      0.9,
      (-sign * PI) / 2,
      '#ffedd9',
      '#3b2b28',
    )
    for (let k = -b.d / 2 + 0.4; k < b.d / 2 - 0.4; k += 0.44) {
      for (let j = 0; j < 3; j++)
        part(
          [0xf4a458, 0xd59470, 0x73a993, 0xf9e6be][(j + Math.floor(k * 6 + 60)) % 4],
          x - sign * 0.13,
          0.5 + 0.68 * j,
          b.z + k,
          0.19,
          0.55,
          0.35,
        )
    }
    for (let k = -b.d / 2; k <= b.d / 2; k += 1.5)
      part(gold, x - sign * 0.23, 1.57, b.z + k, 0.1, 3.1, 0.055)
  }
  for (const b of offices) {
    part(steel, b.x, 1.5, b.z, b.w, 3, b.d)
    part(0x41526b, b.x, 1.78, b.z, b.w + 0.02, 1.4, b.d + 0.03)
    board('ごあんない', 'Information', b.x, 2.77, b.z + b.d / 2 + 0.03, Math.min(3, b.w), 0.55)
  }
  const directions = [
    ['6・7   宝塚方面', 'Takarazuka'],
    ['3・4   大阪梅田方面', 'Osaka-umeda'],
    ['1・2   神戸三宮方面', 'Kobe-sannomiya'],
    ['6・7   宝塚方面', 'Takarazuka'],
  ]
  for (const [i, b] of stairs.entries()) {
    const sign = Math.sign(b.x)
    part(0x433932, b.x, 0.02, b.z, b.w, 0.08, b.d)
    for (const dir of [-1, 1]) {
      part(coal, b.x, 1, b.z + dir * 0.17, b.w, 0.09, 0.13)
      part(0x9da7ab, b.x, 0.54, b.z + dir * 0.17, b.w, 0.88, 0.1)
      for (let k = 0; k < 7; k++)
        part(0x6d7c82, b.x - 2.6 + 0.85 * k, 0.55, b.z + (dir * b.d) / 2, 0.048, 1.01, 0.2)
    }
    part(0xffda71, b.x - sign * 2.6, 0.09, b.z, 0.09, 0.04, b.d - 0.25)
    for (let j = 0; j < 12; j++)
      part(steel, b.x + sign * (j * 0.45 - 2.5), 0.07, b.z, 0.09, 0.09, b.d - 0.25)
    for (const s of [-1, 1]) {
      part(0xb0bdc0, b.x, 0.53, b.z + (s * b.d) / 2, b.w, 1, 0.15)
      part(coal, b.x, 1.08, b.z + (s * b.d) / 2, b.w, 0.12, 0.18)
    }
    board(
      '↓ ' + directions[i][0],
      directions[i][1],
      b.x - sign * 2.8,
      3.33,
      b.z,
      4,
      0.83,
      (-sign * PI) / 2,
    )
  }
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
  scene.add(arrows, leaves)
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
  board('↑ 5　今津方面', 'Imazu', 9, 3.48, 19.05, 4, 0.92, PI)
  board('↑ 中央コンコース', 'Concourse', 9, 3.48, 19.09, 4, 0.92)
  for (const s of [-1, 1]) part(coal, 9 + s * 1.7, 4.32, 19, 0.053, 1, 0.053)
  for (const s of [-1, 1]) {
    const x = 9 + s * 3.21
    strip(x, 33.35, 27.2)
    for (let k = 0; k < 13; k++) {
      part(0xf0e0cb, 9 + s * 4.02, 0.66, 21 + k * 2.1, 0.28, 0.92, 1.92)
      part(0x673042, 9 + s * 4.02, 0.93, 21 + k * 2.1, 0.32, 0.13, 1.94)
    }
  }
  board('5　西宮北口　HK 08', 'Nishinomiya-kitaguchi', 13, 3.25, 32, 4.2, 1, -PI / 2)
  for (let i = 0; i < 3; i++) {
    const z = 25.2 + i * 9.5
    part(0x68142d, 17.2, 1.25, z, 3.2, 2.9, 9.35)
    part(0xf8ebd1, 17.2, 2.89, z, 3.3, 0.4, 9.38)
    for (let k = -3.8; k <= 4; k += 1.5) {
      part(0x335064, 15.57, 1.81, z + k, 0.14, 1.09, 1.1)
      part(0x8ba3ad, 15.48, 1.99, z + k, 0.055, 0.52, 1.02)
    }
  }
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
    scene.add(m)
  }
  const shadowMat = new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false })
  return {
    shadow() {
      const m = new T.Mesh(plane, shadowMat)
      m.rotation.x = -PI / 2
      m.scale.set(1.12, 0.68, 1)
      return m
    },
    update(dt: number) {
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
