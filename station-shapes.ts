import * as T from 'three'
const { sin, cos, PI } = Math
// Horizontal rings from the hem/chin to the top. Each may have a different
// centre, so hair can sweep over the face and flare away at the ends.
type Ring = [y: number, rx: number, rz: number, z?: number, x?: number]
function rings(rows: Ring[], count = 12, flatten = false) {
  const xyz: number[] = [],
    faces: number[] = []
  for (let i = 0; i < rows.length; i++) {
    const [y, w, d, z = 0, x = 0] = rows[i]
    for (let j = 0; j < count; j++) {
      const a = (2 * PI * j) / count
      const front = flatten && cos(a) < 0 ? -Math.sqrt(-cos(a)) : cos(a)
      xyz.push(x + w * sin(a), y, z + d * front)
      if (i) {
        const u = (i - 1) * count + j,
          v = (i - 1) * count + ((j + 1) % count)
        faces.push(u, v, u + count, v, v + count, u + count)
      }
    }
  }
  const top = (rows.length - 1) * count
  for (let j = 1; j < count - 1; j++) faces.push(0, j + 1, j, top, top + j, top + j + 1)
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  mesh.setIndex(faces)
  mesh.computeVertexNormals()
  return mesh
}
export const face = rings(
  [
    [-0.056, 0.022, 0.029, -0.114],
    [-0.029, 0.088, 0.106, -0.066],
    [0.041, 0.148, 0.151, -0.035],
    [0.111, 0.17, 0.171, -0.021],
    [0.179, 0.172, 0.171, -0.016],
    [0.251, 0.145, 0.141, -0.012],
    [0.32, 0.035, 0.034],
  ],
  24,
  true,
)
export const blazer = rings(
  [
    [-0.066, 0.194, 0.146],
    [0.005, 0.186, 0.134],
    [0.033, 0.18, 0.128, 0.003],
    [0.042, 0.182, 0.134, -0.001],
    [0.062, 0.175, 0.125, 0.001],
    [0.126, 0.165, 0.12],
    [0.287, 0.195, 0.138],
    [0.388, 0.219, 0.127],
    [0.419, 0.191, 0.108],
    [0.457, 0.066, 0.081],
  ],
  16,
)
export const shin = rings([
  [-0.408, 0.048, 0.058],
  [-0.35, 0.044, 0.057],
  [-0.26, 0.049, 0.06],
  [-0.128, 0.064, 0.072, 0.008],
  [0, 0.063, 0.067],
])
export const thigh = rings([
  [-0.393, 0.065, 0.073],
  [-0.329, 0.067, 0.079],
  [-0.185, 0.084, 0.089],
  [-0.061, 0.088, 0.093],
  [0.039, 0.078, 0.086],
])
export const sleeve = rings([
  [-0.284, 0.061, 0.064],
  [-0.25, 0.068, 0.077, 0.004],
  [-0.232, 0.06, 0.07, 0.009],
  [-0.209, 0.069, 0.074],
  [-0.186, 0.066, 0.07, -0.003],
  [-0.054, 0.079, 0.078],
  [0.011, 0.073, 0.074],
  [0.058, 0.044, 0.053],
])
export const lock = rings(
  [
    [-0.5, 0.003, 0.007, 0.22],
    [-0.3, 0.24, 0.3, 0.085],
    [0.083, 0.49, 0.45, -0.058],
    [0.31, 0.44, 0.39, -0.02],
    [0.5, 0.119, 0.171, 0.14],
  ],
  9,
)
export const fringe = rings(
  [
    [-0.5, 0.004, 0.008, -0.27],
    [-0.38, 0.229, 0.28, -0.13],
    [-0.09, 0.463, 0.43, -0.048],
    [0.16, 0.5, 0.456, 0.064],
    [0.4, 0.35, 0.29, 0.304],
    [0.5, 0.094, 0.081, 0.45],
  ],
  9,
)
// Clip a tapered glint out of the lock's own triangles. Coordinates are in the
// mesh's local space, including its scale, so the tip can rotate independently.
function hairGlint(source: T.BufferGeometry, side: 1 | -1, height: number) {
  const points = source.getAttribute('position')
  const index = source.getIndex()!
  const xyz: number[] = []
  const plane = (p: T.Vector3) => p.y - height - 0.045 * p.x
  const cuts = [
    (p: T.Vector3) => side * p.z - 0.14,
    (p: T.Vector3) => 0.024 + 0.073 * p.x - plane(p),
    (p: T.Vector3) => 0.024 - 0.073 * p.x - plane(p),
    (p: T.Vector3) => 0.02 + 0.059 * p.x + plane(p),
    (p: T.Vector3) => 0.02 - 0.059 * p.x + plane(p),
  ]
  for (let i = 0; i < index.count; i += 3) {
    let polygon = [0, 1, 2].map((n) =>
      new T.Vector3().fromBufferAttribute(points, index.getX(i + n)),
    )
    for (const distance of cuts) {
      if (!polygon.length) break
      const inside: T.Vector3[] = []
      let a = polygon[polygon.length - 1]
      for (const b of polygon) {
        const u = distance(a),
          v = distance(b)
        if (u > 0 !== v > 0) inside.push(a.clone().lerp(b, u / (u - v)))
        if (v > 0) inside.push(b)
        a = b
      }
      polygon = inside
    }
    for (let k = 2; k < polygon.length; k++)
      for (const p of [polygon[0], polygon[k - 1], polygon[k]])
        xyz.push(p.x, p.y, p.z + side * 0.004)
  }
  const mark = new T.BufferGeometry()
  mark.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  mark.computeVertexNormals()
  return mark
}
export const lockGlint = hairGlint(lock, 1, 0.177)
export const fringeGlint = hairGlint(fringe, -1, 0.041)
export const pleat = rings(
  [
    [-0.34, 0.057, 0.019, 0.204],
    [-0.297, 0.052, 0.018, 0.197],
    [-0.121, 0.045, 0.018, 0.158],
    [0.016, 0.04, 0.016, 0.119],
  ],
  8,
)
export const boot = rings(
  [
    [-0.042, 0.074, 0.131, -0.047],
    [-0.009, 0.075, 0.136, -0.047],
    [0.028, 0.068, 0.119, -0.037],
    [0.077, 0.055, 0.06],
  ],
  14,
)
export const pack = rings(
  [
    [-0.18, 0.106, 0.054],
    [-0.159, 0.151, 0.084],
    [-0.098, 0.158, 0.086],
    [0.126, 0.154, 0.08],
    [0.167, 0.124, 0.062],
    [0.183, 0.08, 0.043],
  ],
  16,
  true,
)
