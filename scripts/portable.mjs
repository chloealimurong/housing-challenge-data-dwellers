// Create a single file for offline presentation. No source downloads or credentials.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const read = (name) => readFileSync('.cache/portable/' + name)
const text = (name) => read(name).toString('utf8')
const icon = 'data:image/svg+xml;base64,' + read('mark.svg').toString('base64')
let html = text('index.html')
const asset = (kind) => {
  const name = html.match(new RegExp('(?:src|href)="(\\./assets/[^"]+\\.' + kind + ')"'))?.[1]
  if (!name) throw Error('Missing bundle for ' + kind)
  return text(name)
}
const js = asset('js').replaceAll('./mark.svg', icon).replaceAll('</script', '<\\/script')
const css = asset('css')
const files = ['pa.json', 'pa-counties.json', 'pa-context.json', 'national-costs.json', 'national-population.json']
const pa = JSON.parse(text('pa.json'))
if (pa.counties.length !== 67) throw Error('Rebuild with make data before packaging')
for (const { fips } of pa.counties) files.push('local/' + fips + '.json', 'local/' + fips + '.geo.json')
const encoded = files.map(
  (f) =>
    '<script type="application/octet-stream" id="pa-data/' +
    f +
    '">' +
    gzipSync(read(f), { level: 9 }).toString('base64') +
    '</script>',
)
const terms = ['LICENSE', 'NOTICE'].map(
  (f) =>
    '<script type="text/plain" id="' + f + '">' + text(f).replaceAll('</script', '<\\/script') + '</script>',
)
html = html
  .replace('./mark.svg', icon)
  .replace(/<script type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + css + '</style>')
  .replace('</body>', () =>
    [...terms, ...encoded, '<script type="module">' + js + '</script>', '</body>'].join('\n'),
  )
if (/(?:src|href)="\.\/assets\//.test(html)) throw Error('Unexpected external assets')
mkdirSync('output/submission', { recursive: true })
writeFileSync('output/submission/Pennsylvania-Explorer.html', html)
console.log('Saved output/submission/Pennsylvania-Explorer.html')
