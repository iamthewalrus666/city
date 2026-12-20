import assert from 'node:assert/strict'
import { Triangle, Vector3 } from 'three'
import { Station } from './station.ts'
import { figure } from './station-people.ts'
import { lock, lockGlint, fringe, fringeGlint } from './station-shapes.ts'

// The small depth bias avoids z-fighting. Removing it must put every glint
// vertex exactly back onto a triangle, even on a tapered, sloping hair tip.
for (const [source, patch, bias] of [
  [lock, lockGlint, 0.004],
  [fringe, fringeGlint, -0.004],
]) {
  const points = source.attributes.position,
    index = source.index
  const faces = []
  for (let i = 0; i < index.count; i += 3) {
    faces.push(
      new Triangle(
        ...[0, 1, 2].map((j) => new Vector3().fromBufferAttribute(points, index.getX(i + j))),
      ),
    )
  }
  const glint = patch.attributes.position
  assert(glint.count >= 3)
  for (let i = 0; i < glint.count; i++) {
    const vertex = new Vector3().fromBufferAttribute(glint, i)
    vertex.z -= bias
    assert(
      faces.some((f) => f.closestPointToPoint(vertex, new Vector3()).distanceTo(vertex) < 1e-6),
    )
  }
}

for (const hero of ['girl', 'boy']) {
  const model = figure(hero, 0)
  const sim = new Station()
  const highlights = model.pieces
    .map(({ p }) => p)
    .filter((p) => p.geometry === lockGlint || p.geometry === fringeGlint)
  assert.equal(highlights.length, 20)
  assert.equal(new Set(highlights.map((p) => p.parent)).size, highlights.length)
  const angles = new Set()
  for (let i = 0; i < 240; i++) {
    if (i === 110) sim.startKick()
    sim.camera += 0.018
    sim.step(1 / 60, i > 20 && i < 170 ? 1 : 0, 0)
    model.pose(sim, sim.time)
    for (const patch of highlights) {
      const parent = patch.parent
      assert.equal(parent.geometry, patch.geometry === lockGlint ? lock : fringe)
      assert(patch.matrixWorld.equals(parent.matrixWorld), 'glint detached from lock')
      if (patch.geometry === lockGlint) angles.add(parent.rotation.x.toFixed(3))
    }
  }
  if (hero === 'girl') assert(angles.size > 50, 'back hair must actually sway')
}
console.log('Hair surface and parent transforms verified for both heroes over 480 frames')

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
