import assert from 'node:assert/strict'
import { Scene, PerspectiveCamera, Mesh, PlaneGeometry } from 'three'
import { Station, worldPoint } from './station.ts'
import { figure, crowd } from './station-people.ts'
import { lock, fringe } from './station-shapes.ts'

// The shader paints the strand itself. Check the live draw buffers, including
// the zero masks for items such as ties that reuse the same geometry.
for (const hero of ['girl', 'boy']) {
  const model = figure(hero, 0)
  const sim = new Station()
  sim.passengers = []
  const scene = new Scene()
  const show = crowd(scene, sim, hero, () => new Mesh(new PlaneGeometry()))
  const camera = new PerspectiveCamera(60, 1, 0.1, 100)
  const marked = model.pieces.filter(({ highlight }) => highlight)
  assert.equal(marked.length, 20)
  assert.equal(marked.filter(({ p }) => p.geometry === fringe).length, 11)
  assert.equal(marked.filter(({ p }) => p.geometry === lock).length, 9)
  const angles = new Set()
  for (let i = 0; i < 240; i++) {
    if (i === 110) sim.startKick()
    sim.camera += 0.018
    sim.step(1 / 60, i > 20 && i < 170 ? 1 : 0, 0)
    const { x, y, z } = worldPoint(sim.player)
    camera.position.set(x, y + 1.6, z + 3)
    camera.lookAt(x, y + 1, z)
    model.pose(sim, sim.time)
    show(sim.time, true, camera)
    const batches = scene.children.filter((m) => m.geometry.hasAttribute('strandTint'))
    assert.equal(batches.length, 2)
    let highlights = 0
    for (const batch of batches) {
      const { position, strandTint } = batch.geometry.attributes
      const source = position.count === lock.attributes.position.count ? lock : fringe
      assert.equal(position.count, source.attributes.position.count)
      assert.equal(batch.material.defines.HAIR, 1)
      const parts = model.pieces.filter(({ p }) => p.geometry === source)
      assert.equal(batch.count, parts.length)
      for (const [j, { p, highlight }] of parts.entries()) {
        const offset = j * 16
        for (let k = 0; k < 16; k++)
          assert.equal(batch.instanceMatrix.array[offset + k], Math.fround(p.matrixWorld.elements[k]))
        if (!highlight) {
          assert.equal(strandTint.getW(j), 0)
          continue
        }
        assert.equal(strandTint.getW(j), source === lock ? 1 : -1)
        assert.equal(strandTint.getX(j), Math.fround(highlight.r))
        assert.equal(strandTint.getY(j), Math.fround(highlight.g))
        assert.equal(strandTint.getZ(j), Math.fround(highlight.b))
        if (source === lock) angles.add(p.rotation.x.toFixed(3))
        highlights++
      }
    }
    assert.equal(highlights, 20)
  }
  if (hero === 'girl') assert(angles.size > 50, 'back hair must actually sway')
  show(sim.time, false, camera)
  assert(scene.children.every((mesh) => mesh.count === 0))
}
console.log('Hair tints on both heroes share each strand draw matrix over 480 frames')

// A low-detail pose can lag visually, but it must never advance or pause an
// actor's simulation. Returning to the foreground immediately refreshes it.
{
  const model = figure('walk', 0)
  const sim = new Station()
  const p = sim.passengers[0]
  p.wait = 1
  model.pose(p, sim.time, true)
  const initial = model.root.position.x
  p.x += 0.08
  sim.step(1 / 60, 0, 0)
  model.pose(p, sim.time, true)
  assert.equal(model.root.position.x, initial)
  assert(p.wait < 1)
  model.pose(p, sim.time)
  assert.equal(model.root.position.x, p.x)
  assert(model.distant.length < model.pieces.length)
}
