import { readFileSync as read, writeFileSync } from 'node:fs'
let html = read('dist/index.html', 'utf8')
  .replace(
    /<script .*?src="(.*?)"><\/script>/,
    (_, path) =>
      '<script type="module">' +
      read('dist' + path, 'utf8').replaceAll('</script', '<\\/script') +
      '</script>',
  )
  .replace(/<link .*?href="(.*?)">/, (_, path) => '<style>' + read('dist' + path, 'utf8') + '</style>')
  .replace(
    /url\(["']?\/(platform.webp|port.webp|assets\/cinzel[^)"']+)["']?\)/g,
    (_, path) =>
      'url(data:' +
      (path.endsWith('webp') ? 'image/webp' : 'font/' + path.split('.').pop()) +
      ';base64,' +
      read('dist/' + path).toString('base64') +
      ')',
  )
for (const lib of ['three', '@fontsource/cinzel'])
  html += '<!--' + read('node_modules/' + lib + '/LICENSE', 'utf8') + '-->'
writeFileSync('AstraCity.html', html)
