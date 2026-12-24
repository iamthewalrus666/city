import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { FrameBudget } from './station-performance.ts'

const read = (name) => readFileSync(new URL('./' + name, import.meta.url), 'utf8')

// FrameBudget: a steady 55 FPS (18ms frames vs 16.7ms ideal) must eventually
// drop quality instead of sitting in the old 1.22x dead zone forever.
{
  const b = new FrameBudget()
  b.target = 60
  for (let i = 0; i < 60 * 10; i++) b.sample(18)
  assert.ok(b.quality < 1, '55 FPS should reduce quality, got ' + b.quality)
  // A single short spike must not drop quality (two-window pressure rule).
  const spike = new FrameBudget()
  spike.target = 60
  for (let i = 0; i < 10; i++) spike.sample(56)
  assert.equal(spike.quality, 1, 'short spike keeps quality')
  // On-target frames recover quality.
  for (let i = 0; i < 60 * 120; i++) b.sample(1000 / 60)
  assert.equal(b.quality, 1, 'on-target frames recover quality')
  // 30 FPS target: 26 FPS (38ms) is pressure, not a dead zone.
  const slow = new FrameBudget()
  slow.target = 30
  for (let i = 0; i < 30 * 10; i++) slow.sample(38)
  assert.ok(slow.quality < 1, '26 FPS at 30 target should reduce quality')
}

// Input guards: modifier chords ignored, movement-key repeats re-register.
for (const file of ['station-ui.ts', 'ui.ts']) {
  const src = read(file)
  assert.match(src, /e\.ctrlKey \|\| e\.metaKey \|\| e\.altKey/, file + ' modifier guard')
  assert.match(src, /heldKeys\.has\(e\.code\)/, file + ' repeat re-add')
  assert.match(src, /'KeyW'.*'ShiftLeft'/s, file + ' held key set')
}

// Mobile = coarse primary pointer only, never maxTouchPoints alone.
for (const file of ['main.ts', 'station-ui.ts', 'station-panels.ts']) {
  const src = read(file)
  assert.ok(!src.includes('maxTouchPoints'), file + ' must not use maxTouchPoints')
  assert.match(src, /pointer:\s?coarse/, file + ' coarse pointer check')
}

// Pad re-anchors on resize instead of clearing held input.
{
  const src = read('pad.ts')
  assert.match(src, /addEventListener\('resize', reanchor\)/, 'pad resize re-anchors')
  assert.ok(!src.includes("addEventListener('resize', clear)"), 'pad resize must not clear')
}

// Audio resume + fullscreen rejection handled; shared-material emissive cloned.
{
  const src = read('main.ts')
  assert.match(src, /ac\.state === 'suspended'.*ac\.resume\(\)\.catch/s, 'audio resume')
  assert.match(src, /request\?\.catch/, 'fullscreen catch')
  assert.equal((src.match(/material = (?:tail|light|goal)\.material\.clone\(\)/g) || []).length, 3,
    'tail/light/goal use cloned materials')
  assert.match(src, /cam\.position\.set\(sim\.x, sim\.y \+ 1\.55, sim\.z\)/, 'camera fallback')
}

// Instance batches guard capacity before writing.
{
  const src = read('station-people.ts')
  assert.match(src, /mesh\.count >= mesh\.instanceMatrix\.count/, 'batch capacity guard')
  assert.match(src, /shades\.count >= shades\.instanceMatrix\.count/, 'shade capacity guard')
  assert.match(src, /console\.warn\(/, 'overflow warns')
}

// Sign atlas: desktop tiling must hold the sign set in at most 2 sheets.
// Measured sign count is >117 and <=156 (4 sheets at 39/sheet), so a sheet
// needs >=78 tiles; tile size must stay reasonably sharp.
{
  const src = read('station-panels.ts')
  const cols = Number(src.match(/const cols = (\d+)/)[1])
  const rows = Number(src.match(/rows = mobile \? \d+ : (\d+)/)[1])
  assert.ok(cols * rows >= 78, `desktop atlas ${cols}x${rows} too small`)
  assert.ok(Math.floor(2048 / cols) >= 320, 'atlas tile too narrow')
  assert.ok(Math.floor(2048 / rows) >= 96, 'atlas tile too short')
}

// Search field text at least 16px (iOS focus zoom), focus visible, motion.
{
  const css = read('station.css')
  const input = css.match(/#route-search input \{[^}]*font: 500 (\d+)px/)
  assert.ok(input && Number(input[1]) >= 16, 'route search input >=16px')
  assert.ok(!/#route-search input \{\s*font-size: 1[0-5]px/.test(css), 'no small search font override')
  for (const file of ['station.css', 'style.css']) {
    const src = read(file)
    assert.match(src, /:focus-visible \{[^}]*outline:/, file + ' focus-visible')
    assert.match(src, /prefers-reduced-motion: reduce/, file + ' reduced motion')
  }
}

console.log('UI/input/render regressions passed')
