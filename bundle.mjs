import { readFileSync as read, writeFileSync } from 'node:fs'

function fail(message) {
  throw new Error('bundle.mjs: ' + message)
}

// Version consistency: package.json is the single source of truth. The
// GitHub Pages redirect (?v=), the title-screen edition, and the README
// heading must all carry the same version, or browsers may keep serving
// a stale offline bundle. (The classic-mode footer "Ver. 2.0.1" is the
// old port town's own version and is intentionally not checked.)
const version = JSON.parse(read('package.json', 'utf8')).version
if (!version) fail('package.json has no version')
const indexSource = read('index.html', 'utf8')
const readme = read('README.md', 'utf8')
for (const [label, pattern, text] of [
  ['index.html ?v= redirect', /searchParams\.set\('v', '([^']+)'\)/, indexSource],
  ['index.html edition display', /class="edition">Ver\. ([^<]+)</, indexSource],
  ['README.md heading', /^# ASTRA CITY (\S+)/m, readme],
]) {
  const found = text.match(pattern)?.[1]
  if (found !== version)
    fail(`version mismatch in ${label}: found ${found ?? '(none)'}, package.json is ${version}`)
}

// Inline the built JS/CSS/assets into one self-contained HTML file.
// Every replacement must actually happen; a silent no-op would ship a
// broken bundle to GitHub Pages and offline downloads.
let html = read('dist/index.html', 'utf8')

let scripts = 0
html = html.replace(/<script .*?src="(.*?)"><\/script>/, (_, path) => {
  scripts++
  return (
    '<script type="module">' +
    read('dist' + path, 'utf8').replaceAll('</script', '<\\/script') +
    '</script>'
  )
})
if (scripts !== 1) fail(`expected exactly 1 script tag to inline, inlined ${scripts}`)

let styles = 0
html = html.replace(/<link .*?href="(.*?)">/, (_, path) => {
  styles++
  return (
    '<style>' + read('dist' + path, 'utf8').replaceAll('</style', '<\\/style') + '</style>'
  )
})
if (styles !== 1) fail(`expected exactly 1 stylesheet link to inline, inlined ${styles}`)

let assets = 0
html = html.replace(
  /url\(["']?\/(platform.webp|port.webp|assets\/cinzel[^)"']+)["']?\)/g,
  (_, path) => {
    assets++
    return (
      'url(data:' +
      (path.endsWith('webp') ? 'image/webp' : 'font/' + path.split('.').pop()) +
      ';base64,' +
      read('dist/' + path).toString('base64') +
      ')'
    )
  },
)
if (assets === 0) fail('no image/font assets were inlined; the asset pattern no longer matches')

for (const lib of ['three', '@fontsource/cinzel']) {
  // Sanitize so license text can never close the HTML comment early.
  const license = read('node_modules/' + lib + '/LICENSE', 'utf8').replaceAll('-->', '-- >')
  html += '<!--' + license + '-->'
}

// Residual external references mean the single file is not self-contained.
for (const [label, pattern] of [
  ['/assets/ path', /\/assets\//],
  ['external script src', /<script[^>]+src=["'](?:\/|https?:)/],
  ['external link href', /<link[^>]+href=["'](?:\/|https?:)/],
  ['src="http reference', /src=["']https?:/],
  ['href="http reference', /href=["']https?:/],
  ['non-data url() reference', /url\(["']?(?!data:)/],
]) {
  const found = html.match(pattern)
  if (found) fail(`residual external reference (${label}): ${found[0]} ...`)
}

writeFileSync('AstraCity.html', html)
console.log(
  `bundle.mjs: AstraCity.html written (${html.length} chars, version ${version}, ` +
    `${assets} assets inlined)`,
)
