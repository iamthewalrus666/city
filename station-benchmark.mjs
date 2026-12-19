// Comparable CPU microbenchmark. Rendering, touch handling and network excluded.
import { strict as assert } from 'node:assert'
const { routeTo, clear, dist, pt, spawn, links } = await import(
  process.env.STATION_SOURCE || './station.ts'
)
const at = (c) => links.find((l) => l.code === c)
const cases = [
  ['straight', spawn, pt(0, 8)],
  ['north response', pt(5.1, -23.37), pt(-5, -9)],
  ['east to clock', pt(14.6, 21), spawn],
  ['north to 5', pt(0, -27.7), pt(13, 43)],
  ['F-P', at('F').exit, at('P').exit],
  ['J-S', at('J').exit, at('S').exit],
  ['N to 7', at('N').exit, pt(-11, -146)],
]
const times = cases.map(() => [])
for (let i = -8; i < 40; i++)
  for (let idx = 0; idx < cases.length; idx++) {
    const [name, a, b] = cases[idx]
    assert.ok(clear(a) && clear(b), name + ' obstructed endpoint')
    const t = performance.now()
    const path = routeTo(a, b)
    if (i >= 0) times[idx].push(performance.now() - t)
    assert.ok(path.length && dist(path.at(-1), b) <= 0.5, name + ' not reachable')
  }
console.log('Node', process.version, 'ms p50/p95 n=40')
times.forEach((a, i) => {
  a.sort((a, b) => a - b)
  console.log(cases[i][0], a[19].toFixed(3), a[37].toFixed(3))
})
