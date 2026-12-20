import * as T from 'three'
import { car, type TrainStop } from './station-train.ts'

type Part = (
  color: number,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  geometry?: T.BufferGeometry,
  ry?: number,
  rz?: number,
  rx?: number,
) => void
type Board = (
  text: string,
  english: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  angle?: number,
  bg?: string,
  ink?: string,
) => void
const burgundy = 0x781931,
  wine = 0x4c1b30,
  oak = 0x9d6544,
  ceiling = 0xffedce
const brass = 0xdbaa61,
  steel = 0xb1b7be,
  jade = 0x266967,
  navy = 0x152945
const { PI } = Math
const strap = new T.TorusGeometry(0.069, 0.012, 4, 12)

// The platform doors remain in the station coordinate system. Only the
// matching train doors are parented to the approaching service.
function doors(parent: T.Group, z: number, platform: boolean, material: T.Material) {
  const w = car.doorHalf
  const leaves = [-1, 1].map((sign) => {
    const blocks: number[][] = []
    function panel(color: number, y: number, height: number, depth: number, width = w, x = 0) {
      blocks.push([color, x, y, width, height, depth])
    }
    if (platform) {
      panel(0xede7dc, 0.55, 1.08, 0.105)
      panel(wine, 0.89, 0.23, 0.115)
      panel(brass, 0.28, 0.084, 0.115)
      panel(steel, 1.105, 0.055, 0.135)
      panel(navy, 0.58, 1.08, 0.122, 0.055, -sign * (w / 2 - 0.028))
    } else {
      panel(burgundy, 1.18, 2.36, 0.076)
      panel(ceiling, 1.6, 1.11, 0.081, w - 0.18)
      panel(0x476478, 1.6, 1.04, 0.086, w - 0.24)
      panel(0x95bbcc, 1.86, 0.51, 0.088, w - 0.25)
      panel(brass, 0.38, 0.031, 0.082)
      panel(wine, 1.18, 2.36, 0.094, 0.045, -sign * (w / 2 - 0.023))
    }
    const leaf = new T.InstancedMesh(new T.BoxGeometry(), material, blocks.length)
    const mat = new T.Matrix4()
    blocks.forEach(([color, x, y, width, height, depth], i) => {
      leaf.setMatrixAt(i, mat.makeScale(width, height, depth).setPosition(x, y, 0))
      leaf.setColorAt(i, new T.Color(color))
    })
    leaf.position.z = z
    parent.add(leaf)
    return { leaf, sign }
  })
  return (fraction: number) => {
    for (const { leaf, sign } of leaves) leaf.position.x = car.doorX + sign * w * (0.5 + fraction)
  }
}

export function boardingGate(ground: T.Group, part: Part, board: Board, paint: T.Material) {
  const x = car.doorX,
    z = car.screen
  const slide = doors(ground, z + 0.064, true, paint)
  for (const sign of [-1, 1]) {
    const side = x + sign * (car.doorHalf + 0.074)
    part(navy, side, 0.61, z, 0.146, 1.22, 0.3)
    part(steel, side, 1.24, z, 0.18, 0.057, 0.32)
    part(brass, side, 0.97, z + 0.153, 0.11, 0.18, 0.018)
    part(steel, x + sign * 1.26, 3.92, z, 0.048, 1.61, 0.054)
    // The two angled strips mark the walk-through opening on the ground.
    part(0x14595e, x + sign * 0.16, 0.034, z + 1.12, 0.43, 0.018, 0.11, undefined, -sign * 0.62)
  }
  part(navy, x, 3.03, z, 3.9, 0.76, 0.15)
  board(
    '2　神戸三宮　乗車口',
    'BOARD HERE   •   KOBE-SANNOMIYA',
    x,
    3.03,
    z + 0.086,
    3.82,
    0.68,
    0,
    '#12565b',
  )
  const signal = new T.Mesh(new T.BoxGeometry(1.72, 0.072, 0.13), new T.MeshBasicMaterial())
  signal.position.set(x, 2.61, z + 0.035)
  ground.add(signal)
  // A fixed sill spans the short gap only at this one pair of doors.
  part(steel, x, -0.024, z - 0.245, car.doorHalf * 2, 0.048, 0.46)
  part(brass, x, 0.008, z - 0.33, car.doorHalf * 2, 0.014, 0.06)
  return (train: TrainStop) => {
    slide(train.screen)
    signal.material.color.setHex(train.warning ? 0xffad39 : train.open ? 0x5bf7ca : 0xf26561)
  }
}

export function passengerCoach(
  layer: T.Group,
  part: Part,
  board: Board,
  paint: T.Material,
  bright: T.BufferGeometry,
  drum: T.BufferGeometry,
) {
  const { x, halfLength: half, halfWidth: side, doorX: door, doorHalf: gap } = car
  const length = 2 * half
  const slide = doors(layer, side + 0.072, false, paint)
  // The floor meets the platform exactly. There is no solid body behind the doors.
  part(wine, x, -0.18, 0, length, 0.31, side * 2)
  part(0x996444, x, -0.035, 0, length, 0.07, side * 2)
  part(0xba885a, x, 0.004, 0, length - 0.12, 0.008, 1.7)
  part(0xe8d9c0, x, 2.73, 0, length, 0.31, 3.16)
  part(0x948679, x, 3.04, 0, 9.9, 0.32, 2.55)
  for (const sign of [-1, 1]) {
    part(brass, x, 0.011, sign * 0.8, length - 0.17, 0.01, 0.028)
    part(0xfff5db, x, 2.55, sign * 0.54, length - 0.32, 0.056, 0.135, bright)
    part(steel, x, 2.35, sign * 0.75, length - 0.5, 0.035, 0.035)
    part(steel, x, 2.46, sign * 1.14, length - 0.17, 0.042, 0.53)
    const end = x + sign * (half - 0.068)
    part(wine, end, 1.3, 0, 0.135, 2.6, 3.1)
    part(0xdfc7a7, end - sign * 0.073, 1.29, 0, 0.028, 2.57, 3.0)
    part(oak, end - sign * 0.1, 1.12, 0, 0.055, 2.24, 0.91)
    part(0x365061, end - sign * 0.14, 1.43, 0, 0.04, 1.09, 0.73)
    board(
      '神戸三宮ゆき',
      'LOCAL    •    KOBE-SANNOMIYA',
      end - sign * 0.18,
      2.23,
      0,
      1.97,
      0.45,
      (-sign * PI) / 2,
    )
    for (let j = 0; j < 12; j++) {
      const xx = x - half + 0.55 + j * 1.06
      if (Math.abs(xx - door) < 1) continue
      part(0xc9bda9, xx, 2.235, sign * 0.75, 0.025, 0.232, 0.036)
      part(0xfff0d7, xx, 2.065, sign * 0.75, 1, 1, 1, strap, PI / 2)
    }
    // Both rows leave an accessible vestibule and a continuous central aisle.
    for (const [a, b] of [
      [x - half + 0.18, door - gap - 0.16],
      [door + gap + 0.16, x + half - 0.18],
    ]) {
      const mid = (a + b) / 2,
        w = b - a
      part(0x422933, mid, 0.2, sign * 1.206, w, 0.38, 0.515)
      part(jade, mid, 0.464, sign * 1.21, w, 0.16, 0.59)
      part(0x377f73, mid, 0.835, sign * 1.393, w, 0.637, 0.14)
      part(0x81ae93, mid, 1.14, sign * 1.388, w, 0.056, 0.15)
      for (let xx = a + 0.6; xx < b; xx += 0.6)
        part(0x195956, xx, 0.465, sign * 1.207, 0.013, 0.169, 0.593)
      for (const xx of [a, b]) {
        part(oak, xx, 0.477, sign * 1.22, 0.049, 0.94, 0.55)
        part(steel, xx, 1.26, sign * 0.962, 0.037, 2.52, 0.037, drum)
      }
    }
    // Cut real window openings into the two side walls.
    const spans =
      sign > 0
        ? [
            [x - half, door - gap],
            [door + gap, x + half],
          ]
        : [[x - half, x + half]]
    for (const [a, b] of spans) {
      const width = b - a,
        mid = (a + b) / 2,
        z = sign * (side - 0.043)
      part(burgundy, mid, 0.59, z, width, 1.18, 0.086)
      part(brass, mid, 0.38, sign * (side + 0.012), width, 0.031, 0.027)
      part(burgundy, mid, 2.36, z, width, 0.46, 0.086)
      part(ceiling, mid, 2.34, sign * (side - 0.11), width, 0.45, 0.063)
      part(oak, mid, 1.184, sign * (side - 0.065), width, 0.062, 0.124)
      part(steel, mid, 1.68, z, width, 0.038, 0.033)
      const count = Math.max(1, Math.round(width / 1.25))
      for (let j = 0; j <= count; j++) {
        const post = a + 0.071 + (j * (width - 0.142)) / count
        part(burgundy, post, 1.65, z, 0.142, 1.005, 0.086)
        part(ceiling, post, 1.65, sign * (side - 0.097), 0.142, 1.002, 0.028)
      }
    }
  }
  part(wine, door, 2.465, side - 0.03, 2 * gap, 0.23, 0.16)
  part(brass, door, 0.012, side - 0.15, 2 * gap, 0.018, 0.23)
  board('普通　神戸三宮', 'LOCAL', x, 2.365, side + 0.034, 1.96, 0.36, 0, '#1c2635', '#ffe9ae')
  board(
    '西宮北口  HK 08',
    'NISHINOMIYA-KITAGUCHI',
    door,
    2.33,
    -side + 0.163,
    2.15,
    0.38,
    0,
    '#74243c',
  )
  board('乗降口　↓', 'EXIT TO PLATFORM', door, 2.455, side - 0.128, 1.58, 0.215, PI, '#15535b')
  return slide
}
