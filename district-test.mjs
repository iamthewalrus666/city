import assert from 'node:assert/strict'
import {
  clear,
  line,
  outline,
  walkGrid,
  pt,
  lower,
  areaName,
  dist,
  shops,
  lowerShops,
  Station,
} from './station.ts'
import { skyCourt, districtProps, streetProps } from './district.ts'
import { Directions, places, Guide } from './station-routes.ts'

const get = (id) => places.find((p) => p.id === id)
for (const id of ['north', 'south', 'east', 'se']) {
  const outside = get(id)
  assert.equal(areaName(outside, false), '改札外　' + outside.name)
}
assert.equal(areaName(get('5'), true), '5号線　今津方面')
assert.equal(areaName(get('clock'), true), 'カリヨンの鐘')
assert.equal(areaName(get('ticketS'), false), '改札外　南改札口')
assert.equal(areaName(get('ticketE'), false), '改札外　東改札口')
function contained(point, shape) {
  let inside = false
  for (let i = 0; i < shape.length; i++) {
    const [x, z] = shape[i],
      [xx, zz] = shape[(i + 1) % shape.length]
    if (z > point.z !== zz > point.z && point.x < ((xx - x) * (point.z - z)) / (zz - z) + x)
      inside = !inside
  }
  return inside
}
let cells = 0
for (let i = 0; i < walkGrid.size; i++) {
  if (!walkGrid.free[i]) continue
  const q = walkGrid.point(i)
  assert.equal(walkGrid.key(q), i)
  if (lower(q)) continue
  assert(
    contained(q, outline) && !contained(q, skyCourt),
    'walkable tile outside the floor ' + JSON.stringify(q),
  )
  cells++
}
assert(cells > 16000)
assert.equal(new Set(places.map((p) => p.id)).size, places.length)
for (const b of [...districtProps, ...streetProps]) {
  assert(!clear(b), 'solid fixture at ' + JSON.stringify(b))
}
for (const [i, b] of [...shops, ...lowerShops].entries()) {
  const door = get('shop' + (i + 1))
  assert(door && clear(door) && lower(door) === lower(b))
  const face = pt(
    Math.max(b.x - b.w / 2, Math.min(b.x + b.w / 2, door.x)),
    Math.max(b.z - b.d / 2, Math.min(b.z + b.d / 2, door.z)),
  )
  assert(dist(door, face) < 1.24 && line(door, face, -0.001), b.name + ' door not on customer side')
}
for (const [from, to] of [
  ['gardens', 'walk'],
  ['walk', 'se'],
  ['se', 'east'],
  ['acta', 'library'],
  ['taxi', 'nw'],
  ['cycle', 'bus'],
  ['arts', 'south'],
]) {
  const path = new Directions(get(to)).from(get(from))
  assert(path && path.points.every((p) => !p.passage && !p.gate), from + ' to ' + to)
}
for (const [x, z, name] of [
  [56, -32, '時計回廊'],
  [-48, 26, '音楽広場'],
  [55, 44, '空中遊歩道'],
  [55, 21, '噴水の庭'],
]) {
  assert(areaName(pt(x, z)).includes(name))
}
const sim = new Station(),
  guide = new Guide()
guide.select(get('walk'), sim)
Object.assign(sim.player, pt(55, 45.4))
guide.update(sim)
assert(!guide.target && sim.message.includes('到着'))
console.log(
  cells +
    ' upper walkable cells inside the rendered floor, 20 accessible shop fronts and public loops passed',
)
