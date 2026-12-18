import { useState } from 'react'
import { FileSpreadsheet, Image, FileCode2, FileText } from 'lucide-react'
import type { FeatureCollection } from 'geojson'
import { openBrief } from './Brief'
import { backtest, breakdown, constants, specs, type Params, type Scenario } from './model'
import {
  evaluate,
  full,
  scenarios,
  keyOf,
  layerNames,
  dateISO,
  paramValue,
  costModeNames,
  type Area,
  type CostMode,
  type Layer,
  type Local,
  type PA,
  type Results,
} from './data'

type Report = {
  data: PA
  rows: Area[]
  active: Area | null
  county: Area | null
  local: Local | null
  scenario: Scenario
  p: Params
  mode: CostMode
  layer: Layer
  state: Results
  results: Results
  map: boolean
  shape: FeatureCollection | null
}
function save(blob: Blob, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(link.href), 1500)
}
const cell = (x: unknown) =>
  x == null || (typeof x === 'number' && !Number.isFinite(x)) ? '' : typeof x === 'number' ? String(+x.toFixed(8)) : '"' + String(x).replaceAll('"', '""') + '"'
export function reportCSV(a: Report) {
  const lines: unknown[][] = [
    ['Data Dwellers', a.data.name ?? 'Pennsylvania', a.data.live ? 'Live Census request' : 'Saved benchmark', '5-year housing stock change', dateISO()],
    ['Focus', a.active?.name ?? a.data.name ?? 'Pennsylvania', full[a.scenario], layerNames[a.layer]],
    ['Cost rule', costModeNames[a.mode]],
    ['ADU scope', a.p.aduSqft < 600 ? 'Exploratory size below benchmark' : 'Benchmark size or larger'],
    [
      'Ranges',
      'Vary one input at a time. Baseline held fixed for each policy. Transit includes only counties with records.',
    ],
    [
      'Geography',
      'Tracts and subdivisions are modeled independently. Do not sum them to reproduce county results. County cost proxies apply. Subdivisions inherit county transit coverage.',
    ],
    [],
    ['Input', 'Value', 'Unit', 'Low', 'High', 'Status', 'Explanation', 'Source'],
  ]
  for (const [key, v] of Object.entries({ ...specs, ...constants }))
    lines.push([v.label, a.p[key] ?? v.value, v.unit, v.low, v.high, v.status, v.note, v.source])
  lines.push(
    [],
    [
      'Scope',
      'Area',
      'GEOID',
      'Scenario',
      'Stock',
      'Net homes',
      'Net low',
      'Net high',
      'Net %',
      'Added',
      'Added low',
      'Added high',
      'Additional per 1000 homes',
      'Additional per 1000 low',
      'Additional per 1000 high',
      'Areas covered',
      'Areas total',
      'Permit cost',
      'Cost source',
      'Major stations',
      'All stop records',
      'Rural share',
      'Predicted growth %',
      'Observed growth %',
      'Error (points)',
      'Growth method',
      'Yearly loss rate %',
      'Data note',
    ],
  )
  function add(scope: string, area: Area | null, r: Results) {
    const units = area?.units ?? a.rows.reduce((n, c) => n + c.units, 0)
    const b = area && !area.geoid ? backtest(area, a.p) : null
    const detail = area && !area.unavailable ? breakdown(area, a.p) : null
    for (const k of scenarios) {
      const x = r[k]
      lines.push([
        scope,
        area?.name ?? a.data.name ?? 'Pennsylvania',
        area ? keyOf(area) : (a.data.code ?? '42'),
        full[k],
        units,
        x?.net,
        x?.low,
        x?.high,
        x && units ? (100 * x.net) / units : null,
        x?.delta,
        x?.deltaLow,
        x?.deltaHigh,
        ...[x?.delta, x?.deltaLow, x?.deltaHigh].map((v) =>
          v != null && units && k !== 'baseline' && area ? (1000 * v) / units : null,
        ),
        x?.covered,
        x?.total,
        area?.hardCost,
        area?.costSource,
        area?.stops,
        area?.allStops,
        area && !area.geoid ? area.ruralShare : null,
        b ? b.predicted * 100 : null,
        b ? b.actual * 100 : null,
        b ? b.error * 100 : null,
        detail?.growthMethod === 'population' ? 'Population estimates' : detail ? 'Recent building pace' : null,
        detail ? detail.lossRate * 100 : null,
        area?.missing?.join(' / ') ||
          (area?.geoid?.length === 10 && k === 'tod' && x
            ? 'County station proxy'
            : !x
              ? 'Insufficient evidence'
              : x.covered < x.total
                ? 'Partial transit coverage'
                : ''),
      ])
    }
  }
  add('State', null, a.state)
  if (a.active) add('Selection', a.active, a.results)
  for (const row of a.rows) add('County', row, evaluate([row], a.p))
  for (const row of a.local?.tracts ?? []) add('Tract', row, evaluate([row], a.p))
  lines.push([], ['Source', 'Vintage', 'Retrieved', 'URL', 'Terms'])
  for (const v of a.data.sources) lines.push([v.name, v.vintage, v.accessed, v.url, v.terms])
  return '\uFEFF' + lines.map((line) => line.map(cell).join(',')).join('\r\n') + '\r\n'
}
async function mapBlob(a: Report, png: boolean) {
  const svg = document.getElementById('impact-map')?.cloneNode(true) as SVGSVGElement
  if (!svg) throw Error('Map not available')
  svg.querySelectorAll('[pointer-events="none"][stroke="#172f3b"]').forEach((el) => el.remove())
  svg.setAttribute('width', '1260')
  svg.setAttribute('height', '644')
  svg.setAttribute('y', '105')
  svg.querySelector('g.view')?.removeAttribute('transform')
  const label = document.querySelector('.map-foot b')?.textContent ?? ''
  const title = (document.querySelector('.crumb b')?.textContent ?? 'Pennsylvania') + ' · ' + label
  const settings = Object.entries(specs)
    .filter(([, v]) => v.scope === a.scenario || v.scope === 'baseline')
    .map(([k, v]) => v.label + ' ' + paramValue(k, a.p[k]))
  const words = [costModeNames[a.mode], ...settings].join('  ·  ').split(' ')
  const lines = ['']
  for (const word of words) {
    if (lines.at(-1)!.length + word.length > 115) lines.push('')
    lines[lines.length - 1] += word + ' '
  }
  const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  const legend = Array.from(document.querySelectorAll<HTMLElement>('.legend span'))
    .map(
      (item, i) =>
        `<rect x="${38 + i * 195}" y="767" width="184" height="16" fill="${item.style.background}"/><text x="${38 + i * 195}" y="805" font-size="13">${escape(item.title)}</text>`,
    )
    .join('')
  const note = [
    ...lines,
    ...(a.scenario === 'adu' && a.p.aduSqft < 600
      ? ['Exploratory ADU size below the 600 sq ft benchmark.']
      : []),
    'Hatched areas lack data. Policy gains are separate scenarios. Values are estimates, not confidence limits.',
    'ACS 2019–23 and 2014–18 · Census BPS 2021–25 · Census TIGERweb / us-atlas · 2020 Census',
    'Transit data adapted from USDOT Bureau of Transportation Statistics National Transit Map, Sep 2026 · CC BY 3.0 US',
  ]
  const height = 860 + note.length * 24
  const xml = `<svg xmlns="http://www.w3.org/2000/svg" width="1260" height="${height}" viewBox="0 0 1260 ${height}" font-family="Arial, sans-serif" font-size="15" fill="#153b3b">
 <rect width="100%" height="100%" fill="#fff"/><text x="38" y="40">DATA DWELLERS  /  FIVE-YEAR OUTLOOK  /  ${dateISO()}</text>
 <text x="38" y="86" font-size="32" font-weight="bold">${escape(title)}</text>
 <rect y="105" width="1260" height="644" fill="#e4eeef"/>${new XMLSerializer().serializeToString(svg)}${legend}
 ${note.map((line, i) => `<text x="38" y="${847 + i * 24}">${escape(line)}</text>`).join('')}</svg>`
  const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' })
  if (!png) return blob
  const url = URL.createObjectURL(blob)
  try {
    const img = new window.Image()
    img.src = url
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 2520
    canvas.height = height * 2
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height)
    return await new Promise<Blob>((yes, no) =>
      canvas.toBlob((b) => (b ? yes(b) : no(Error('No image'))), 'image/png'),
    )
  } finally {
    URL.revokeObjectURL(url)
  }
}
export function Exports(a: Report) {
  const [message, status] = useState('')
  const extent = document.querySelector('.crumb b')?.textContent
  const show =
    a.map &&
    (!a.county || !!extent) &&
    !!document.getElementById('impact-map') &&
    !!document.querySelector('.legend span')
  async function download(ext: string) {
    status('Preparing download…')
    try {
      const file =
        ext === 'csv'
          ? new Blob([reportCSV(a)], { type: 'text/csv;charset=utf-8' })
          : await mapBlob(a, ext === 'png')
      save(
        file,
        `data-dwellers-${ext === 'csv' && a.active ? keyOf(a.active) : extent ? a.county?.fips : 'pa'}-${a.scenario}-${dateISO()}.${ext}`,
      )
      status(ext.toUpperCase() + ' download prepared.')
    } catch {
      status('This export is unavailable. Try the map view or the CSV.')
    }
  }
  return (
    <div className="prose">
      <h3>
        {a.active?.name ?? a.data.name ?? 'Pennsylvania'} · {full[a.scenario]}
      </h3>
      <p>
        The report includes the current inputs, sources, ranges, statewide totals, every county, the baseline
        check{a.local ? ' and all tracts in this county' : ''}.
      </p>
      <button className="btn primary" onClick={() => download('csv')}>
        <FileSpreadsheet /> Download CSV
      </button>
      <h3>Policy brief (PDF)</h3>
      <p>
        A five-page brief for {a.data.name ?? 'Pennsylvania'} at your current assumptions: the comparison,
        the largest county gains and a map for each reform, and the sources. Choose Save as PDF in the print
        dialog.
      </p>
      <button
        className="btn"
        onClick={() => {
          const opened = openBrief({ data: a.data, rows: a.rows, p: a.p, shape: a.shape, mode: costModeNames[a.mode] })
          status(opened ? 'Brief opened in a new window.' : 'Allow pop-ups for this site to open the brief.')
        }}
      >
        <FileText /> Open PDF brief
      </button>
      <h3>Map image</h3>
      <p>
        {show
          ? 'Full ' +
            (extent ? extent + ' tract' : (a.data.name ?? 'Pennsylvania') + ' county') +
            ' map with assumptions and sources. The image shows all areas without the selection outline.'
          : 'Choose a loaded map with estimates to download an image.'}
      </p>
      <div className="flex flex-wrap gap-2">
        <button className="btn" disabled={!show} onClick={() => download('png')}>
          <Image /> Download PNG
        </button>
        <button className="btn" disabled={!show} onClick={() => download('svg')}>
          <FileCode2 /> Download SVG
        </button>
      </div>
      <p role="status">{message}</p>
    </div>
  )
}
