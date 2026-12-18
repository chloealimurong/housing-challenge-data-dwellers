// A printable policy brief for whichever state, data and assumptions are open.
// Every sentence is generated from the loaded counties and current settings, so
// the same brief works for the Pennsylvania benchmark and any live state. The
// browser's print dialog saves it as a PDF.
import { geoBounds, geoMercator, geoPath } from 'd3-geo'
import type { FeatureCollection } from 'geojson'
import { breakdown, defaults, specs, type Params } from './model'
import { dateISO, evaluate, full, paramValue, type Area, type PA } from './data'

type Policy = 'adu' | 'fees' | 'tod'
type BriefInput = { data: PA; rows: Area[]; p: Params; shape: FeatureCollection | null; mode: string }

const esc = (s: unknown) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const num = (x: number) => Math.round(x).toLocaleString('en-US')
const add = (x: number) => (x >= 0.5 ? '+' : '') + num(x)
const breaks = [0.1, 0.25, 0.5, 1]
const palette = ['#deefeb', '#9edace', '#4cb5a3', '#137e72', '#092f49']
const policies: Policy[] = ['adu', 'fees', 'tod']

export function briefHTML({ data, rows, p, shape, mode }: BriefInput) {
  const place = data.name ?? 'Pennsylvania'
  const results = evaluate(rows, p)
  const stock = rows.reduce((s, r) => s + r.units, 0)
  const detail = new Map(rows.map((r) => [r.fips, breakdown(r, p)]))
  const value = (r: Area, k: Policy) => detail.get(r.fips)?.[k] ?? null
  const rate = (r: Area, k: Policy) => {
    const v = value(r, k)
    return v == null || !r.units ? null : (1000 * v) / r.units
  }
  const ranked = (k: Policy, by: 'count' | 'rate') =>
    rows
      .filter((r) => (by === 'count' ? value(r, k) : rate(r, k)) != null)
      .sort((a, b) => (by === 'count' ? value(b, k)! - value(a, k)! : rate(b, k)! - rate(a, k)!))
  const short = (r: Area) => esc(r.name.replace(/ (County|Parish|Borough|Census Area|Municipality|city)$/, ''))
  const changed = Object.keys(specs).filter((k) => p[k] !== defaults[k])

  let path: ReturnType<typeof geoPath> | null = null
  if (shape?.features.length) {
    const [[w], [e]] = geoBounds(shape)
    const middle = w <= e ? (w + e) / 2 : (w + e + 360) / 2
    path = geoPath(geoMercator().rotate([-middle, 0]).fitExtent([[8, 8], [612, 352]], shape)).digits(2)
  }
  const byId = new Map(rows.map((r) => [r.fips, r]))
  function map(k: Policy) {
    if (!path || !shape) return '<p class="note">County outlines were unavailable for this map.</p>'
    const fill = (r: Area | undefined) => {
      const x = r && rate(r, k)
      return x == null ? 'url(#nodata)' : palette[breaks.filter((t) => x >= t).length]
    }
    const paths = shape.features
      .map((f) => `<path d="${path!(f) ?? ''}" fill="${fill(byId.get(String(f.id)))}" stroke="#fff" stroke-width="0.8"/>`)
      .join('')
    const keys = ['Under 0.10', '0.10 to 0.25', '0.25 to 0.50', '0.50 to 1', '1 or more']
      .map((label, i) => `<span><i style="background:${palette[i]}"></i>${label}</span>`)
      .join('')
    return `<figure><h2>Extra homes per 1,000 existing homes</h2><svg viewBox="0 0 620 360" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="nodata" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#f4e6cf"/><path d="M0 6L6 0" stroke="#ab7548"/></pattern></defs>${paths}</svg><figcaption>${keys}<span><i class="nd"></i>No estimate</span></figcaption></figure>`
  }
  function table(k: Policy) {
    const r = results[k]
    const top = ranked(k, 'count').slice(0, 5)
    const lead = ranked(k, 'rate')[0]
    const body = top
      .map((c) => `<tr><td>${short(c)}</td><td>${num(c.units)}</td><td>${add(value(c, k)!)}</td><td>${rate(c, k)!.toFixed(2)}</td></tr>`)
      .join('')
    const total = r
      ? `<tr class="state"><td>${esc(place)}</td><td>${num(stock)}</td><td>${add(r.delta)}</td><td>${((1000 * r.delta) / stock).toFixed(2)}</td></tr>`
      : ''
    return `<div><h2>Largest county gains</h2><table><thead><tr><th>County</th><th>Existing homes</th><th>Extra homes</th><th>Per 1,000</th></tr></thead><tbody>${body}${total}</tbody></table>
    ${lead ? `<p class="note">Highest rate: <b>${short(lead)}</b> at ${rate(lead, k)!.toFixed(2)} extra homes per 1,000.</p>` : ''}
    ${r && r.covered < r.total ? `<p class="note">${r.covered} of ${r.total} counties have the inputs this estimate needs. The rest are left out of the total.</p>` : ''}</div>`
  }
  const pages: string[] = []
  const page = (topic: string, title: string, lead: string, body: string) =>
    pages.push(`<section><header><b>Data Dwellers</b><span>${esc(place)} policy brief · ${esc(topic)} · ${dateISO()}</span></header><h1>${title}</h1><p class="lead">${lead}</p>${body}<footer>${esc(data.live ? 'Live Census request' : 'Saved benchmark')} · Five-year change in housing stock · Page ${pages.length + 1}</footer></section>`)

  const b = results.baseline
  const order = policies.filter((k) => results[k]).sort((x, y) => results[y]!.delta - results[x]!.delta)
  page(
    'Overview',
    order.length
      ? `${esc(full[order[0]])} adds the most homes in ${esc(place)}`
      : `Five-year housing outlook for ${esc(place)}`,
    b
      ? `Under current rules ${esc(place)} adds about <strong>${add(b.net)} net homes</strong> in five years (range ${num(b.low)} to ${num(b.high)}) across ${rows.length} counties and ${num(stock)} existing homes. Each reform below is compared with that baseline on its own. Adding them together would count some lots twice.`
      : `The baseline is unavailable because a county lacks housing stock or recent construction counts.`,
    `<table class="wide"><thead><tr><th>Reform</th><th>Extra homes</th><th>Range, one input at a time</th><th>Counties covered</th></tr></thead><tbody>${policies
      .map((k) => {
        const r = results[k]
        return r
          ? `<tr><td>${esc(full[k])}</td><td>${add(r.delta)}</td><td>${num(r.deltaLow)} to ${num(r.deltaHigh)}</td><td>${r.covered} of ${r.total}</td></tr>`
          : `<tr><td>${esc(full[k])}</td><td colspan="3">Insufficient data</td></tr>`
      })
      .join('')}</tbody></table>
    <p class="note">${changed.length ? 'Changed assumptions: ' + changed.map((k) => esc(specs[k].label) + ' ' + esc(paramValue(k, p[k]))).join('; ') + '.' : 'All assumptions are at their starting values.'} Cost rule: ${esc(mode)}. Ranges carry no probability.</p>
    ${(data.notes ?? []).map((n) => `<p class="note">${esc(n)}</p>`).join('')}`,
  )
  const leads: Record<Policy, string> = {
    adu: 'Allow one accessory dwelling unit of at least 600 sq ft on each single-family lot.',
    fees: 'Cut development fees from $50,000 to $25,000 per home and count the rental projects that newly cover their costs.',
    tod: 'Allow extra homes on single-family lots near rail, subway and light rail stations.',
  }
  for (const k of policies) {
    const r = results[k]
    const top = ranked(k, 'count')[0]
    page(
      full[k],
      r && top ? `${short(top)} leads in ${esc(full[k].toLowerCase())}` : esc(full[k]),
      `${leads[k]} ${r ? `The model estimates <strong>${add(r.delta)} extra homes</strong> in ${esc(place)} over five years.` : 'The inputs for this estimate are unavailable.'}`,
      `<div class="pair">${table(k)}${map(k)}</div>`,
    )
  }
  page(
    'Sources and limits',
    'What this brief can and cannot tell you',
    'These are screening estimates under stated assumptions. They cannot establish construction commitments, affordability, loan approval or which parcels qualify.',
    `<ul>${data.sources.map((s) => `<li><b>${esc(s.name)}</b> · ${esc(s.vintage)} · ${esc(s.terms)}<br><span class="note">${esc(s.notes)}</span></li>`).join('')}</ul>`,
  )
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(place)} policy brief | Data Dwellers</title><style>
@page{size:11in 8.5in;margin:0.45in}*{box-sizing:border-box}body{margin:0;font:13px/1.45 Arial,sans-serif;color:#153b3b}
section{page-break-after:always;min-height:7.5in;position:relative;padding-bottom:28px}section:last-child{page-break-after:auto}
header{display:flex;justify-content:space-between;border-bottom:2px solid #137e72;padding-bottom:6px;margin-bottom:14px;color:#08695f}
h1{font-size:26px;margin:4px 0 8px}h2{font-size:15px;margin:0 0 6px}.lead{font-size:15px;max-width:9in}
table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #d7e3e3;padding:5px 6px;text-align:left}th{background:#eef5f4}
tr.state td{font-weight:bold;border-top:2px solid #137e72}.pair{display:grid;grid-template-columns:1fr 1.15fr;gap:22px;margin-top:10px}
svg{width:100%;height:auto}figure{margin:0}figcaption{display:flex;flex-wrap:wrap;gap:10px;font-size:11px}figcaption i{display:inline-block;width:12px;height:12px;margin-right:4px;vertical-align:middle}
i.nd{background:repeating-linear-gradient(135deg,#f4e6cf,#f4e6cf 3px,#ab7548 3px,#ab7548 4px)}.note{color:#4a6464;font-size:12px}
footer{position:absolute;bottom:0;left:0;right:0;font-size:11px;color:#4a6464;border-top:1px solid #d7e3e3;padding-top:4px}
li{margin-bottom:8px}
</style></head><body>${pages.join('')}</body></html>`
}

/** Open the brief in a new window and offer the print dialog, where Save as PDF is a destination. */
export function openBrief(input: BriefInput) {
  const html = briefHTML(input)
  const win = window.open('', '_blank')
  if (!win) return false
  win.document.open()
  win.document.write(html)
  win.document.close()
  // Automated browsers capture the page directly instead of printing.
  if (!navigator.webdriver) setTimeout(() => win.print(), 600)
  return true
}
