/**
 * Pennsylvania committee brief, December 2026.
 *
 * Run from the Data Dwellers repository root in a POSIX shell.
 *   make setup
 *   node scripts/committee.mjs
 *
 * The default output is output/Pennsylvania-Committee-Brief.pdf. For a different destination, append an unused repository-relative
 * PDF path in an existing directory, for example output/brief-02.pdf.
 * Existing files are never replaced. The checked-in county snapshot is enough.
 * No Census key, raw data downloads or external map services are required.
 *
 * Uses the project's Python model and Playwright Chromium. Rendering can vary
 * with system fonts. The calculation and layout checks run before writing.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { isAbsolute } from 'node:path'
import { chromium } from '@playwright/test'
import { geoMercator, geoPath } from 'd3-geo'
import assert from 'node:assert/strict'
const destination = process.argv[2] ?? 'output/Pennsylvania-Committee-Brief.pdf'
if (
  process.argv.length > 3 ||
  isAbsolute(destination) ||
  destination.split('/').includes('..') ||
  !destination.endsWith('.pdf')
) {
  throw Error('Provide one relative .pdf file path in this checkout.')
}
if (!process.argv[2]) mkdirSync('output', { recursive: true })
if (existsSync(destination)) throw Error('Destination exists. Choose an unused filename. No files changed.')
if (!existsSync('public/pa.json') || !existsSync('.venv/bin/python')) {
  throw Error('Run make setup in the Data Dwellers checkout and launch from its root.')
}

// Keep the statewide total and county-level calculations on the same reference inputs.
const pa = JSON.parse(readFileSync('public/pa.json'))
const shape = JSON.parse(readFileSync('public/pa-counties.json'))
const mark = 'data:image/svg+xml;base64,' + readFileSync('public/mark.svg').toString('base64')
const data = JSON.parse(
  execFileSync(
    '.venv/bin/python',
    [
      '-B',
      '-c',
      `
import json
from dwellers.model import analyze, breakdown, backtest, defaults
rows = json.load(open('public/pa.json'))['counties']
changes=[{}, {'todMiles':.25}, {'todMiles':.25,'todRedev':.005},{'todMiles':.25,'todRedev':.005,'uptake':.03},{'hardScale':1.25}]
print(json.dumps(dict(results=[analyze(rows,p) for p in changes], county={r['fips']:breakdown(r) for r in rows},
 past=sum(backtest(r)['error']*r['oldUnits'] for r in rows),inputs=defaults)))
`,
    ],
    { encoding: 'utf8' },
  ),
)
const [base, shorter, slow, uptake, expensive] = data.results
const rows = pa.counties.map((r) => ({
  ...r,
  short: r.name.replace(' County', ''),
  detail: data.county[r.fips],
}))
const stock = rows.reduce((sum, r) => sum + r.units, 0)
const total = (k) => rows.reduce((s, r) => s + (r.detail[k] ?? 0), 0)
const get = (name) => rows.find((c) => c.short === name)
const philly = get('Philadelphia')
const num = (x) => Math.round(x).toLocaleString('en-US')
const pct = (x, places = 0) => (100 * x).toFixed(places) + '%'
const add = (x) => '+' + num(x)
const rate = (r, k) => (r.detail[k] == null ? null : (r.detail[k] * 1000) / r.units)
const bracket = (r, isBase = false) =>
  isBase ? num(r.low) + '–' + num(r.high) : num(r.deltaLow) + '–' + num(r.deltaHigh)
// Holding the radius fixed, additional homes are linear in redevelopment.
const crossover = (base.fees.delta / shorter.tod.delta) * data.inputs.todRedev
const names = { adu: 'Accessory dwelling units', fees: '50% fee cut', tod: 'Transit density' }
for (const k of Object.keys(names)) {
  assert(Math.abs(total(k) - base[k].delta) < 1e-7)
  assert(Math.abs(base[k].delta - pa.reference[k].delta) < 1e-7)
}
const order = (k, metric = 'count') =>
  rows
    .filter((r) => r.detail[k] != null)
    .sort((a, b) => (metric === 'count' ? b.detail[k] - a.detail[k] : rate(b, k) - rate(a, k)))
assert.deepEqual(
  ['adu', 'fees', 'tod'].map((k) => [order(k)[0].short, order(k, 'rate')[0].short]),
  [
    ['Montgomery', 'Chester'],
    ['Philadelphia', 'Chester'],
    ['Philadelphia', 'Philadelphia'],
  ],
)
const coverage = {
  rail: rows.filter((c) => c.stops > 0).length,
  other: rows.filter((c) => c.stops === 0).length,
  unknown: rows.filter((c) => c.stops === null).length,
}
// These checks protect the explanatory text if benchmark parameters change.
assert.deepEqual([coverage.rail, coverage.other, coverage.unknown], [8, 46, 13])
assert.equal(rows.filter((r) => r.costSource !== 'multifamily').length, 31)
assert.equal(Math.round(base.tod.delta / data.inputs.todRedev / data.inputs.todExtra / 1000), 530)
assert.deepEqual(
  [
    data.inputs.todMiles,
    data.inputs.todRedev,
    data.inputs.todExtra,
    data.inputs.uptake,
    data.inputs.feeTotal,
    data.inputs.feeCut,
  ],
  [0.5, 0.01, 2, 0.02, 50000, 25000],
)
assert(base.tod.delta > base.fees.delta && base.fees.delta > base.adu.delta)
assert(slow.fees.delta > slow.tod.delta && uptake.adu.delta > uptake.fees.delta)
const sources = {
  census:
    '<a href="https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/">U.S. Census Bureau, ACS 2019–23</a>',
  map: '<a href="https://github.com/topojson/us-atlas/blob/master/LICENSE">U.S. Atlas © Michael Bostock, ISC</a>',
  permit: '<a href="https://www2.census.gov/econ/bps/County/">Census Building Permits Survey 2021–25</a>',
  transit:
    '<a href="https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/NTAD_National_Transit_Map_Stops/FeatureServer/0">USDOT BTS, National Transit Map, Sep 2026</a> (<a href="https://creativecommons.org/licenses/by/3.0/us/">CC BY 3.0 US</a>)',
  older:
    '<a href="https://www2.census.gov/programs-surveys/acs/summary_file/2018/prototype/5YRData/">ACS 2014–18</a>',
}
const projection = geoMercator().fitExtent(
  [
    [8, 10],
    [530, 300],
  ],
  shape,
)
const path = geoPath(projection).digits(2)
// The two housing rate maps share the same numeric breaks. The transit map
// distinguishes an observed zero from counties with no stop records.
function countyMap(k) {
  const transit = k === 'tod'
  const labels = transit
    ? [
        ['Philadelphia', 519, 308],
        ['Allegheny', 15, 335],
      ]
    : k === 'adu'
      ? [
          ['Montgomery', 514, 210],
          ['Chester', 333, 335],
        ]
      : [
          ['Philadelphia', 512, 225],
          ['Chester', 341, 335],
        ]
  const palette = transit
    ? ['#107967', '#d4e8e6', 'url(#nodata)']
    : ['#deefeb', '#9edace', '#4cb5a3', '#137e72', '#092f49']
  const keys = transit
    ? [
        coverage.rail + ' with rail stations',
        coverage.other + ' with other stops',
        coverage.unknown + ' with no records',
      ]
    : ['Under 0.10', '0.10 to <0.25', '0.25 to <0.50', '0.50 to <1', '1 or more']
  const color = (r) =>
    transit
      ? r.stops === null
        ? palette[2]
        : r.stops
          ? palette[0]
          : palette[1]
      : palette[[0.1, 0.25, 0.5, 1].filter((t) => rate(r, k) >= t).length]
  const paths = shape.features
    .map((f) => {
      const row = rows.find((r) => r.fips === f.id)
      return `<path d="${path(f)}" fill="${color(row)}" stroke="#fff" stroke-width="1.12" stroke-linejoin="round"/>`
    })
    .join('')
  const callouts = labels
    .map(([name, dx, dy]) => {
      const r = get(name)
      const [x, y] = path.centroid(shape.features.find((f) => f.id === r.fips))
      const lineEnd = dy > 300 ? dx + 24 : dx - 6
      const lineY = dy > 300 ? dy - 21 : dy - 7
      const pts = `${x},${y} ${dy > 300 ? x : dx - 15},${lineY} ${lineEnd},${lineY}`
      const val = transit ? num(r.stops) + ' stations' : rate(r, k).toFixed(2)
      return `<polyline points="${pts}" fill="none" stroke="white" stroke-width="4"/><polyline points="${pts}" fill="none" stroke="#13384a" stroke-width="1.45"/><circle cx="${x}" cy="${y}" r="4.2" fill="white" stroke="#13384a" stroke-width="2"/><text x="${dx}" y="${dy}" font-weight="bold" fill="#13384a" font-size="18.5">${name}</text><text x="${dx}" y="${dy + 21}" fill="#08695f" font-weight="600" font-size="18">${val}</text>`
    })
    .join('')
  const mapTitle = transit ? 'Transit records by county' : 'Extra homes per 1,000 existing homes'
  return `<figure><h2>${mapTitle}</h2><svg role="img" aria-label="${mapTitle}" viewBox="0 0 645 366" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="nodata" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#f4e6cf"/><path d="M0 6L6 0M-1 1L1 -1M5 7L7 5" stroke="#ab7548" stroke-width="1.3"/></pattern></defs>${paths}${callouts}</svg><figcaption class="${transit ? 'rail' : ''}">${keys.map((label, i) => `<span><i style="background:${palette[i].startsWith('url') ? 'repeating-linear-gradient(135deg,#f4e6cf,#f4e6cf 3px,#ab7548 3px,#ab7548 4px)' : palette[i]}"></i>${label}</span>`).join('')}</figcaption></figure>`
}
function rankings(k) {
  const ranked = order(k),
    rateWinner = order(k, 'rate')[0]
  const display = ranked.slice(0, 4)
  const table = display
    .map(
      (row, i) =>
        `<tr><td>${row.short}</td><td>${num(row.units)}</td><td class="${i === 0 ? 'winner' : ''}">${add(row.detail[k])}</td><td class="${row === rateWinner ? 'winner' : ''}">${rate(row, k).toFixed(2)}</td></tr>`,
    )
    .join('')
  return `<div class="rankings"><h2>Four largest county gains</h2><table><thead><tr><th>County</th><th>Existing homes</th><th>Extra homes</th><th>Per 1,000</th></tr></thead><tbody>${table}<tr class="state"><td>Pennsylvania</td><td>${num(stock)}</td><td>${add(base[k].delta)}</td><td>${((base[k].delta * 1000) / stock).toFixed(2)}</td></tr></tbody></table>
 <p class="method">${k === 'adu' ? `The model assumes 2% of the ${num(total('able'))} owners with space, equity and income build because of the reform.` : `The model uses current rents to estimate which rental projects could cover costs. New rents may differ.`}</p></div>`
}
const pages = []
const page = (topic, title, subtitle, body, ask, source, css = '') => {
  const n = pages.length + 1
  pages.push(`<section class="${css}"><header><div><img src="${mark}">Data Dwellers</div><span>Pennsylvania committee brief &nbsp; / &nbsp; ${topic}</span></header>
 <main><h1>${title}</h1><p class="lead">${subtitle}</p>${body}</main>
 <aside>${ask}</aside>
 <footer><span>${source}</span><b>0${n} &nbsp;/&nbsp; 04</b></footer></section>`)
}
page(
  'Accessory dwelling units',
  'Montgomery leads in ADUs. Chester leads per 1,000 homes',
  `Allowing one accessory dwelling unit (ADU) on each single-family lot could add <strong>${num(base.adu.delta)} homes</strong> across Pennsylvania in five years. Chester starts with fewer homes, so its smaller gain makes a bigger difference locally.`,
  `<div class="pair">${rankings('adu')}${countyMap('adu')}</div>`,
  '<b>Where should a pilot start?</b> Test local bids and owner interest in Montgomery for total homes and in Chester for growth relative to the existing supply.',
  `Data Dwellers model · ${sources.census} · Rates use unrounded gains divided by all existing homes, multiplied by 1,000. Map adapted from ${sources.map}.`,
)
page(
  'Development fees',
  `A 50% fee cut could add ${num(base.fees.delta)} homes in five years`,
  `Cutting fees from $50,000 to $25,000 per home gives Philadelphia the largest modeled gain at <strong>${add(philly.detail.fees)} homes</strong>. Chester has the highest rate at <strong>${rate(get('Chester'), 'fees').toFixed(2)} per 1,000</strong> existing homes.`,
  `<div class="pair reverse">${countyMap('fees')}${rankings('fees')}</div>`,
  `<b>Do local project budgets support the estimate?</b> Raising all permit valuations by 25% cuts the modeled gain to ${num(expensive.fees.delta)} homes. Check bids before assuming the cut will unlock new projects.`,
  `Data Dwellers model · ${sources.census} · ${sources.permit} · 31 counties use a substitute cost. Map adapted from ${sources.map}.`,
)
page(
  'Transit density',
  `Philadelphia accounts for ${pct(philly.detail.tod / base.tod.delta)} of the transit gain`,
  `Allow three homes in place of one near rail, metro and streetcar stations. The model estimates <strong>${add(base.tod.delta)} homes</strong> over five years in the counties with transit records, including <strong>${add(philly.detail.tod)} in Philadelphia County</strong>.`,
  `<div class="pair"><div class="evidence"><h2>What the records show</h2><p>The transit file reports stops in ${base.tod.covered} of 67 counties. We identified ${num(rows.reduce((s, r) => s + (r.stops || 0), 0))} qualifying station locations in eight counties. The effect remains unknown in the 13 counties without records.</p>
 <h2>What the model assumes</h2><p>Station counts and land area suggest about 530,000 single-family lots lie within half a mile. We assume the reform prompts 1% of those lots to redevelop, adding two extra homes per lot.</p></div>${countyMap('tod')}</div>`,
  '<b>Which lots would gain new building rights?</b> Check walking routes, current zoning and past redevelopment near Philadelphia stations before relying on the statewide ranking.',
  `${sources.census} · Stops grouped from ${sources.transit} · Map adapted from ${sources.map}.`,
)
const changeRow = (k) =>
  `<tr><td>${names[k]}</td><td class="${k === 'tod' ? 'winner' : ''}">${add(base[k].delta)}</td><td>${bracket(base[k])}</td><td class="${k === 'fees' ? 'winner' : ''}">${add(slow[k].delta)}</td><td class="${k === 'adu' ? 'winner' : ''}">${add(uptake[k].delta)}</td></tr>`
page(
  'Policy comparison',
  'How much redevelopment would change the ranking?',
  `The model estimates <strong>${add(base.baseline.net)} net homes</strong> over five years under current rules. The table shows what each reform could add above that baseline. The same lot could qualify under several rules, so keep the gains separate.`,
  `<div class="changes"><table><thead><tr><th>Extra homes in five years</th><th>Starting<br>estimate</th><th>Range from changing<br>one input at a time</th><th>Shorter radius and<br>slower redevelopment</th><th>Both changes and<br>higher ADU uptake</th></tr></thead><tbody>${['tod', 'fees', 'adu'].map(changeRow).join('')}</tbody></table>
 <div class="context"><div><h2>How the lead changes</h2><p>Cut the station radius to a quarter mile and lower redevelopment from 1% to 0.5%. The fee cut leads. Raise ADU uptake from 2% to 3% as well and ADUs lead.</p></div>
 <div><h2>What the ranges mean</h2><p>Each range holds the baseline fixed and carries no probability. The baseline itself missed ${num(-data.past)} homes in a historical check. Use these results to prioritize local research.</p></div></div></div>`,
  `<b>Would about ${Math.round(crossover * 1000)} extra lots per 1,000 redevelop near stations?</b> Within a quarter mile, the five-year redevelopment rate that puts transit level with the fee cut is about ${(crossover * 100).toFixed(2)}%.`,
  `Data Dwellers estimates · ${sources.census} and ${sources.older} · ${sources.permit} · ${sources.transit}.`,
  'last',
)
const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Pennsylvania committee brief | Data Dwellers</title><style>
@page{size:1440px 810px;margin:0}*{box-sizing:border-box}
body{font:24px/1.33 "Helvetica Neue",Arial,sans-serif;color:#112f43;margin:0;font-variant-numeric:tabular-nums;-webkit-print-color-adjust:exact}
section{position:relative;width:1440px;height:810px;break-after:page;background:white}section:last-child{break-after:auto}
header,footer,header div,figcaption,figcaption span{display:flex;align-items:center}
header,footer{justify-content:space-between;padding:0 60px}
header{height:66px;border-bottom:1px solid #d1dfdf}header div{font-size:26px;font-weight:700;letter-spacing:-1px;gap:11px}header img{width:39px}header span{font-size:19px;font-weight:500;color:#30645f}
main{padding:0 60px}h1,h2,p,figure{margin:0}
h1{font-size:47px;line-height:1.14;letter-spacing:-1.55px;margin:22px 0 12px;font-weight:700}
h2{font-size:25px;font-weight:650;line-height:1.23;letter-spacing:-.4px}
.lead{font-size:25px;line-height:1.32;color:#344d5a}
strong,.winner{font-weight:700;color:#006c5e}
.pair{display:grid;grid-template-columns:638px 634px;gap:48px;margin-top:23px}
figure h2{margin-left:15px}figure svg{width:100%;height:330px;display:block;margin-top:2px}
figcaption{gap:16px;justify-content:center;margin-top:4px}
figcaption span{font-size:16px;gap:6px;white-space:nowrap}figcaption.rail span{font-size:17px}figcaption.rail{gap:25px}
figcaption i{display:inline-block;width:16px;height:16px}
table{width:100%;border-collapse:collapse;text-align:right;font-size:23px;margin-top:18px}
th{font-size:19px;font-weight:500;text-align:right;color:#3c5b6a;padding:0 0 10px;border-bottom:2px solid #527780}
td{padding:6.5px 0;border-bottom:1px solid #d2e0e3}
td:first-child,th:first-child{text-align:left}
.state td{font-weight:650;background:#eef7f5;border-bottom:0}.state td:first-child{padding-left:9px}.state td:last-child{padding-right:6px}
.method{margin-top:15px;font-size:21px;line-height:1.35;color:#354e5a}
.evidence h2{color:#006c5e;font-size:27px}.evidence p{margin-top:10px;font-size:24px;line-height:1.34}.evidence p+h2{margin-top:24px}
aside{position:absolute;left:0;bottom:54px;background:#103548;color:white;width:100%;height:99px;padding:17px 60px;font-size:24px;line-height:1.34}
aside b{color:#abecd3;font-weight:650}footer{height:54px;position:absolute;width:100%;left:0;bottom:0;font-size:14px;color:#405e66}
footer b{font-size:16px;white-space:nowrap;font-weight:500}a{color:inherit;text-underline-offset:2px}footer span{max-width:1220px}
.changes table{margin-top:28px;font-size:25px}.changes th{vertical-align:bottom;font-size:20px}.changes td{font-size:25px;padding:10px 0}.changes td:not(:first-child){font-size:27px}.changes .winner{font-weight:750;color:#006c5e}
.context{display:grid;grid-template-columns:1fr 1fr;gap:48px;margin-top:26px}
.context h2{font-size:24px;color:#006c5e}.context p{margin-top:6px;font-size:21.5px;line-height:1.35}
</style></head><body>${pages.join('')}</body></html>`
// Generate the entire PDF in memory and check all four layouts first. The
// exclusive create flag also protects against a concurrent run with this path.
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } })
  await page.setContent(html)
  await page.evaluate(() => document.fonts.ready)
  const fit = await page.locator('section').evaluateAll((sections) =>
    sections.map((s) => {
      const aside = s.querySelector('aside')
      const footer = s.querySelector('footer')
      return (
        s.querySelector('main').getBoundingClientRect().bottom < aside.getBoundingClientRect().top &&
        aside.scrollHeight <= aside.clientHeight &&
        footer.scrollHeight <= footer.clientHeight &&
        s.scrollWidth <= s.clientWidth
      )
    }),
  )
  assert.deepEqual(
    fit,
    [true, true, true, true],
    'Content overflow. Check font substitution or revised data.',
  )
  const pdf = await page.pdf({ printBackground: true, preferCSSPageSize: true, tagged: true })
  writeFileSync(destination, pdf, { flag: 'wx' })
  console.log('Wrote four pages to ' + destination)
} finally {
  await browser.close()
}
