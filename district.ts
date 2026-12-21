// Extensions are fictional public spaces. Keep every footprint shared by movement,
// the route grid, the guide drawing and the instanced scenery. North = -Z.
import type { Rect } from './station.ts'
const block = (x: number, z: number, w: number, d: number): Rect => ({ x, z, w, d })
export const squares = [
  block(56.5, -26, 15, 24), // ACTA arcade
  block(56.5, 25, 15, 28), // gardens
  block(-52, 28, 18, 22), // arts
  block(55, 46, 6, 14), // garden promenade
  block(45, 56, 26, 6),
]
// Open sky inside the pedestrian circuit. Separate from the stair cutouts.
export const skyCourt = [
  [32, 26],
  [49, 26],
  [49, 39],
  [52, 39],
  [52, 53],
  [32, 53],
]
export const fountain = block(56.5, 25, 4.2, 4.2)
export const piano = block(-52, 27, 4.8, 4.6)
export const books = block(56.5, -21, 3.4, 3.8)
export const upperTrees = [
  [51, -35],
  [61, -35],
  [51, -16.5],
  [61, -16.5],
  [51.5, 14],
  [61.5, 14],
  [51.5, 35.5],
  [61.5, 35.5],
  [-46, 20],
  [-58, 20],
  [-46, 36],
  [-58, 36],
  [56.5, 55],
  [39, 57.5],
].map(([x, z]) => block(x, z, 1.8, 1.8))
export const courtSeats = [
  [56.5, -34.5],
  [56.5, -16],
  [56.5, 15],
  [56.5, 34.5],
  [-52, 19.5],
  [-52, 36.5],
  [45.5, 57.7],
].map(([x, z]) => block(x, z, 3.4, 0.82))
export const flowerBeds = [
  block(50.1, 30.6, 1.1, 4.8),
  block(62.9, 30.6, 1.1, 4.8),
  block(50.1, 17.9, 1.1, 3.5),
  block(62.9, 17.9, 1.1, 3.5),
  block(-44.2, 23.35, 1.35, 2.5),
  block(-44.2, 32.85, 1.35, 2.5),
  block(53, 46, 1, 7.5),
  block(57, 46, 1, 7.5),
]
export const districtProps = [fountain, piano, books, ...upperTrees, ...courtSeats, ...flowerBeds]
export const streetSeats = [
  [-39, -126],
  [-36, -134],
  [-22, -134.5],
  [-36, -63.4],
  [-18, -62.9],
  [28, -63],
  [37, -70.8],
].map(([x, z]) => block(x, z, 3.4, 0.82))
export const bikeRacks = [
  block(-43, -131, 5.2, 1.2),
  block(-39, -71, 5.2, 1.2),
  block(36, -66, 5.2, 1.2),
]
export const streetProps = [...streetSeats, ...bikeRacks]
