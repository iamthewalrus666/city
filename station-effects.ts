import * as T from 'three'
import { type Station, kickDuration, worldPoint } from './station'
const { sin, cos, PI } = Math
// The slash follows the rising instep. It only lasts during extension, while
// contact sparks depend on a successful hit in the simulation.
export function actionEffects(scene: T.Scene, sim: Station) {
  const pieces = 24
  const mat = new T.MeshBasicMaterial({
    color: 0xffdb82,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
  })
  const streaks = [mat, mat.clone()].map((m, i) => {
    if (i === 1) m.color.setHex(0xfffcdf)
    const geometry = new T.BufferGeometry()
    const xyz = new T.BufferAttribute(new Float32Array((pieces + 1) * 6), 3)
    xyz.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute('position', xyz)
    const faces: number[] = []
    for (let n = 0; n < pieces; n++) {
      const j = n * 2
      faces.push(j, j + 1, j + 2, j + 1, j + 2, j + 3)
    }
    geometry.setIndex(faces)
    const arc = new T.Mesh(geometry, m)
    arc.frustumCulled = false
    scene.add(arc)
    return { arc, xyz }
  })
  const burst = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ color: 0xffdc78, transparent: true, depthWrite: false }),
    12,
  )
  burst.frustumCulled = false
  scene.add(burst)
  const tmp = new T.Object3D()
  return () => {
    const p = sim.player
    const pos = worldPoint(p)
    const t = kickDuration - sim.kick
    for (const [i, { arc, xyz }] of streaks.entries()) {
      arc.visible = t > 0.1 && t < 0.425
      if (!arc.visible) continue
      const advance = T.MathUtils.smoothstep(t, 0.1, 0.32)
      arc.material.opacity =
        (1 - T.MathUtils.smoothstep(t, 0.3, 0.425)) * (i ? 0.95 : 0.62) * Math.min(1, advance * 8)
      arc.position.set(pos.x, pos.y + 0.82, pos.z)
      arc.rotation.y = p.yaw
      for (let j = 0; j <= pieces; j++) {
        const u = j / pieces
        const angle = -1.2 + (1.69 + 0.1 * i) * advance - (1 - u) * 1.37 * advance
        for (let k = 0; k < 2; k++) {
          const r = 1.125 - i * 0.106 - k * (i ? 0.025 : 0.083) * Math.sin(u * PI)
          xyz.setXYZ(j * 2 + k, 0.1 + 0.48 * (1 - u), sin(angle) * r, -cos(angle) * r)
        }
      }
      xyz.needsUpdate = true
    }
    burst.visible = !!sim.impact && sim.impactTime > 0
    if (!burst.visible) return
    const a = 1 - sim.impactTime / 0.19
    const h = sim.victim?.role === 'seat' ? 1.05 : 1.24
    burst.position.set((pos.x + sim.impact!.x * 4) / 5, h, (pos.z + sim.impact!.z * 4) / 5)
    burst.material.opacity = Math.min(1, (1 - a) * 1.8)
    for (let i = 0; i < 12; i++) {
      const angle = (i * PI) / 6 + 0.15
      const l = (0.12 + 0.46 * a) * (i % 2 ? 0.7 : 1)
      tmp.position.set(l * cos(angle), l * sin(angle), cos(i * 4.58) * l * 0.81)
      tmp.rotation.z = angle
      tmp.scale.set((1 - a) * 0.2, 0.023, 0.022)
      tmp.updateMatrix()
      burst.setMatrixAt(i, tmp.matrix)
    }
    burst.instanceMatrix.needsUpdate = true
  }
}
