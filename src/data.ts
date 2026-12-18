import type { FeatureCollection } from 'geojson'
import { analyze, backtest, breakdown, specs, type Params, type Row, type Scenario } from './model'

export type Area = Row & {
  geoid?: string
  bpsUnits: number
  bpsMultifamily: number
  bpsStateCost: number
  bpsAllCost: number | null
  bpsMultifamilyCost: number | null
  stations?: [number, number][]
  rawRailStops?: number
  unavailable?: boolean
  missing?: string[]
  originalCost?: number
}
export type Source = {
  name: string
  url: string
  accessed: string
  notes: string
  terms: string
  vintage: string
}
export type Results = ReturnType<typeof analyze>
export type PA = {
  counties: Area[]
  statewide?: Area
  sources: Source[]
  reference: Results
  code?: string
  name?: string
  live?: boolean
  notes?: string[]
}
export type Local = { tracts: Area[]; places: Area[]; geometry: FeatureCollection; county: string }
export const scenarios: Scenario[] = ['baseline', 'adu', 'tod', 'fees']
export const labels = {
  baseline: 'Current policy',
  adu: 'Accessory dwellings',
  tod: 'Transit density',
  fees: '50% fee cut',
}
export const full = {
  baseline: 'Current policy',
  adu: 'Accessory dwelling units',
  tod: 'Transit-oriented density',
  fees: 'Development fee reduction',
}
export const short = { baseline: 'Baseline', adu: 'ADUs', tod: 'Transit density', fees: 'Fee cut' }
export const descriptions = {
  baseline: 'Continue recent construction under current rules and subtract estimated housing losses.',
  adu: 'Allow one detached or semi-detached ADU of at least 600 sq ft on an existing single-family lot, with no extra parking.',
  tod: 'Allow taller buildings near major transit stations. Convert the extra floor area into additional homes per redeveloped lot.',
  fees: 'Lower development fees from $50,000 to $25,000 per unit. Estimate how many more rental projects could cover their costs.',
}
export const limits = {
  baseline:
    'The survey spans five years. It cannot predict a shift in the economy, future demolitions or projects already in the pipeline.',
  adu: 'This screen assumes independent income and equity distributions. It omits existing debts, rental properties and parcel-level zoning. It cannot establish loan approval or lot eligibility.',
  tod: 'The coverage proxy assumes evenly scattered homes and stations. It does not measure walking routes, bus service, actual zoning or commitments to build.',
  fees: 'Contract rents represent existing homes. Permit valuations approximate construction costs. The result cannot establish how many developers will build or whether renters will save money.',
}
export const costNames: Record<string, string> = {
  multifamily: 'County · 5+ units',
  all: 'County · all types',
  state: 'State · 5+ units',
  national: 'National average',
  alternative: 'Alternate proxy',
}
// Preserve small expected gains. A tiny positive number is different from a known zero.
export function n(x: number | null | undefined, digits?: number) {
  if (x == null || !Number.isFinite(x)) return '—'
  if (digits == null && x !== 0 && Math.abs(x) < 0.01) return x > 0 ? '<0.01' : '−<0.01'
  const maximumFractionDigits = digits ?? (Math.abs(x) < 1 ? 2 : 0)
  return x.toLocaleString('en-US', { maximumFractionDigits })
}
export const signed = (x: number | null | undefined, digits?: number) =>
  x == null ? '—' : (x > 0 && (digits == null || +x.toFixed(digits) > 0) ? '+' : '') + n(x, digits)
export const money = (x: number | null | undefined) => (x == null ? '—' : '$' + n(x))
export const pct = (x: number | null | undefined, digits = 2) => (x == null ? '—' : n(100 * x, digits) + '%')
export const paramValue = (key: keyof Params, x: number) => {
  const u = specs[key].unit
  return u === 'share'
    ? pct(x)
    : u.startsWith('$')
      ? money(x) + (u === '$' ? '' : u.slice(1))
      : u === '×'
        ? n(x, 2) + '×'
        : n(x, 2) + ' ' + u
}
export const keyOf = (r: Area) => r.geoid || r.fips
export const sum = (rows: Area[], fn: (r: Area) => number) => rows.reduce((s, r) => s + fn(r), 0)
export const costModeNames = {
  team: 'Team rule',
  state: 'State instead of all types',
  sparse: 'Include small multifamily samples',
}
export type CostMode = keyof typeof costModeNames
export function costRows(rows: Area[], mode: CostMode) {
  return rows.map((r) => {
    if (mode === 'team' || r.costSource !== 'all') return r
    const hardCost = mode === 'state' ? r.bpsStateCost : r.bpsMultifamilyCost
    return hardCost ? { ...r, originalCost: r.hardCost, costSource: 'alternative', hardCost } : r
  })
}
export const geoName = (r: Area) => r.name.replace(/ County$/, '')
export async function loadJSON<T>(file: string, signal?: AbortSignal): Promise<T> {
  // A portable release embeds one compressed copy of each generated table.
  // Decode only the files needed for the current viewport.
  const embedded = typeof document !== 'undefined' && document.getElementById('pa-data/' + file)?.textContent
  if (embedded) {
    const bytes = Uint8Array.from(atob(embedded), (c) => c.charCodeAt(0))
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    return new Response(stream).json()
  }
  const res = await fetch('./' + file, { signal })
  if (!res.ok || res.headers.get('content-type')?.includes('html')) throw Error('Data unavailable')
  return res.json()
}
export async function localData(row: Area, signal: AbortSignal): Promise<Local> {
  const base = 'local/' + row.fips
  const [raw, geometry] = await Promise.all([
    loadJSON<{ tracts: Area[]; places: Area[] }>(base + '.json', signal),
    loadJSON<FeatureCollection>(base + '.geo.json', signal),
  ])
  const props = new Map(geometry.features.map((f) => [String(f.id), f.properties]))
  const tracts = raw.tracts.map((t) => {
    const geo = props.get(t.geoid!)
    return {
      ...row,
      ...t,
      fips: row.fips,
      stops: geo?.stops ?? null,
      areaKm2: geo?.areaKm2 ?? 0,
      allStops: null,
      oldUnits: 0,
      oldBuilt: 0,
    }
  })
  return {
    county: row.fips,
    tracts,
    geometry,
    places: raw.places.map((t) => ({ ...row, ...t, fips: row.fips, oldUnits: 0, oldBuilt: 0 })),
  }
}
export function inspect(rows: Area[], p: Params) {
  const details = rows.map((r) => breakdown(r, p))
  const total = (key: keyof (typeof details)[number]) => details.reduce((s, d) => s + Number(d[key] ?? 0), 0)
  return { details, total, one: details[0] }
}
export function evaluate(rows: Area[], p: Params) {
  if (rows.some((row) => row.unavailable || !row.units))
    return { baseline: null, adu: null, tod: null, fees: null }
  return analyze(rows, p)
}
export type Layer = 'homes' | 'rate' | 'stops' | 'error' | 'cost'
export const layerNames = {
  homes: 'Homes',
  rate: 'Per 1,000 homes',
  stops: 'Major stops',
  error: 'Baseline error',
  cost: 'Permit value per unit',
}
export function mapValue(row: Area, p: Params, scenario: Scenario, layer: Layer) {
  if (layer === 'cost') return row.hardCost
  if (layer === 'stops') return row.stops
  if (layer === 'error') return row.geoid ? null : (backtest(row, p)?.error ?? null)
  if (row.unavailable || !row.units) return null
  const b = breakdown(row, p)[scenario]
  return b == null ? null : layer === 'homes' ? b : (1000 * b) / row.units
}
export function mapLabel(x: number | null, layer: Layer) {
  if (x === null || !Number.isFinite(x)) return 'No estimate'
  if (layer === 'cost') return money(x)
  if (layer === 'error') return signed(100 * x, 2) + ' pp'
  if (layer === 'stops') return n(x)
  return n(x, layer === 'rate' && Math.abs(x) >= 1 ? 2 : undefined)
}
export const dateISO = () => new Date().toISOString().slice(0, 10)
export const sourcesURL = 'https://www.census.gov/programs-surveys/acs/data/summary-file.2023.html'
export const bpsURL = 'https://www2.census.gov/econ/bps/County/'
export const btsURL = 'https://www.bts.gov/national-transit-map'
