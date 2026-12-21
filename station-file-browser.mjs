import { webkit } from 'playwright'
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const src = process.env.GAME_HTML || 'AstraCity.html'
const folder = process.env.SHOTS || 'scratch/file-entry'
fs.mkdirSync(folder, { recursive: true })
const entry = pathToFileURL(src).href
const b = await webkit.launch({ executablePath: process.env.WEBKIT })
const p = await b.newPage({ viewport: { width: 790, height: 455 } })
p.setDefaultTimeout(90000)
const errors = []
const extra = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('request', (r) => {
  if (!(r.url() === entry || r.url().startsWith('data:') || r.url().startsWith('blob:')))
    extra.push(r.url().slice(0, 80))
})
await p.context().setOffline(true)
const take = (name) => p.screenshot({ path: folder + '/offline-' + name + '.png' })
try {
  await p.goto(entry)
  assert.equal(p.url(), entry)
  await p.evaluate(() => document.fonts.ready)
  const version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version
  assert.equal(await p.innerText('.edition'), 'Ver. ' + version)
  await take('title')
  await p.click('#play')
  await p.waitForFunction(() => document.getElementById('place')?.textContent.includes('カリヨン'))
  await take('spawn')
  await p.keyboard.press('m')
  assert.equal(await p.innerText('#route-count'), '56')
  await p.selectOption('#route-kind', 'city')
  await p.fill('#route-query', 'タクシー乗り場')
  assert.equal(await p.innerText('#route-count'), '1')
  await p.keyboard.press('Enter')
  assert.match(await p.innerText('#route-summary'), /タクシー乗り場/)
  await take('route')
  await p.click('#route-return')
  await p.waitForSelector('#route-stop')
  await p.keyboard.press('n')
  assert.deepEqual(await p.locator('[data-section]').allInnerTexts(), [
    '街の依頼',
    'レース',
    'お店',
    '写真帳',
    '手配度',
  ])
  await p.click('[data-section=shops]')
  assert.equal(await p.locator('[data-item]').count(), 20)
  await p.click('[data-section=photos]')
  assert.equal(await p.locator('[data-subject]').count(), 8)
  await p.click('[data-section=races]')
  assert.equal(await p.locator('[data-course]').count(), 3)
  await p.click('[data-section=jobs]')
  assert.equal(await p.locator('[data-job]').count(), 7)
  await p.click('[data-accept]')
  await p.waitForSelector('#near-action')
  await p.keyboard.press('e')
  await p.waitForFunction(() => document.getElementById('note-active').innerText.includes('定期券'))
  await take('action')
  await p.keyboard.down('d')
  await p.waitForFunction(() => !document.getElementById('place').innerText.includes('カリヨン'))
  await p.keyboard.up('d')
  await p.keyboard.press('Escape')
  await p.waitForSelector('#station-dialog')
  await take('pause')
  await p.click('#restart')
  await p.waitForFunction(() => document.getElementById('place').innerText.includes('カリヨン'))
  assert.equal(await p.innerText('#note-balance'), '¥650')
  assert(!(await p.isVisible('#note-active')))
  assert.deepEqual(errors, [])
  assert.deepEqual(extra, [])
  console.log(
    'Standalone game, file URL, real-time WebKit, offline. Title, 56 map pins, taxi search, 5 pages (7/3/20/8), job, keyboard walk, pause and return passed. 0 external requests and 0 page errors.',
  )
} catch (e) {
  await take('failed')
  throw e
} finally {
  await b.close()
}
