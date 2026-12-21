// Check the assembled UI, including the active objective overlay. Use taps at
// every size so an element covered by another control cannot pass by accident.
import assert from 'node:assert/strict'
import { playtest } from './play-session.mjs'
const sizes = [
  [320, 568],
  [390, 844],
  [568, 320],
  [844, 390],
  [820, 1180],
  [1180, 820],
]
const sections = ['jobs', 'races', 'shops', 'photos', 'search']
await playtest(
  'layouts',
  async ({ p, tap, tick, resize, shot }) => {
    const issues = []
    async function check(stage) {
      const problems = await p.evaluate((stage) => {
        const issues = []
        const panel = document.getElementById('station-notes')
        const bounds = panel.open
          ? panel.getBoundingClientRect()
          : { left: 0, top: 0, right: innerWidth, bottom: innerHeight }
        const selectors = panel.open
          ? [
              '#note-exit',
              '[data-section]',
              '.note-buttons button',
              '.note-options',
              '.note-detail',
              '#note-sections',
              '.note-buttons',
              '#note-body',
            ]
          : [
              '#note-open',
              '#photo-start',
              '#dash',
              '#pad',
              '#turn',
              '#kick',
              '#punch',
              '#freeze',
              '#plan',
              ...(stage === 'pickup'
                ? ['#note-active', '#near-action']
                : stage === 'guide'
                  ? ['#note-active', '#route-stop']
                  : []),
            ]
        for (const selector of selectors)
          for (const el of document.querySelectorAll(selector)) {
            const b = el.getBoundingClientRect()
            if (
              b.left < bounds.left - 1 ||
              b.top < bounds.top - 1 ||
              b.right > bounds.right + 1 ||
              b.bottom > bounds.bottom + 1 ||
              b.width < 20 ||
              b.height < 20
            )
              issues.push([selector, 'bounds', b.x, b.y, b.width, b.height])
            if (panel.open && el.scrollWidth > el.clientWidth + 1)
              issues.push([selector, 'overflow', el.scrollWidth - el.clientWidth])
            if (!panel.open || el.tagName === 'BUTTON') {
              const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)
              if (!el.contains(hit)) issues.push([selector, 'covered by', hit?.id || hit?.tagName])
            }
          }
        return issues
      }, stage)
      if (problems.length) {
        console.log(p.viewportSize().width, stage, JSON.stringify(problems))
        issues.push(...problems)
      }
    }
    for (const [w, h] of sizes) {
      await resize(w, h)
      await check('free')
      await tap('#dash')
      assert.equal(await p.getAttribute('#dash', 'aria-pressed'), 'true')
      await tap('#freeze')
      assert(await p.isVisible('#station-dialog'))
      await tap('#continue')
      assert.equal(await p.getAttribute('#dash', 'aria-pressed'), 'false')
      await tap('#note-open')
      assert.deepEqual(
        await p.locator('[data-section]').evaluateAll((els) => els.map((el) => el.dataset.section)),
        sections,
      )
      for (const section of sections) {
        await tap('[data-section=' + section + ']')
        assert(await p.isVisible('.notes-' + section))
        await check(section)
        if (w === 320 || w === 568 || section === 'search') await shot(section + w)
      }
      await tap('[data-resume]')
      assert(!(await p.isVisible('#station-notes')))
      console.log(w, h, 'five tabs and return')
    }
    await tap('#note-open')
    await tap('[data-section=jobs]')
    await tap('[data-accept]')
    await tick()
    for (const stage of ['pickup', 'guide']) {
      for (const [w, h] of sizes) {
        await resize(w, h)
        await check(stage)
        await tap('#dash')
        assert.equal(await p.getAttribute('#dash', 'aria-pressed'), 'true')
        await tap('#dash')
        assert.equal(await p.getAttribute('#dash', 'aria-pressed'), 'false')
        await shot(stage + w)
      }
      if (stage === 'pickup') {
        await tap('#near-action')
        await tick()
      }
    }
    assert.deepEqual(issues, [])
  },
  { touch: true, engine: process.env.LAYOUT_ENGINE || 'chromium', seed: true },
)
