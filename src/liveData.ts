// Optional exploration. Only the published Pennsylvania snapshot is benchmarked.
// The complete field request fits within the Census API's 50-variable limit.
import { loadJSON, type PA } from './data'
import { analyze, type Row } from './model'

const endpoint = 'https://api.census.gov/data/2023/acs/acs5'
const fields = {
  units: 'B25001_001E', built2020: 'B25034_002E',
  p25: 'B25076_001E', p50: 'B25077_001E', p75: 'B25078_001E',
  ownUnits: 'B25081_001E', withMort: 'B25081_002E',
  occupiedUnits: 'B25032_001E', renterUnits: 'B25032_013E',
  ownDet: 'B25032_003E', ownAtt: 'B25032_004E',
  sfDet: 'B25024_002E', sfAtt: 'B25024_003E',
}
const brackets = (table: string, count: number) =>
  Array.from({ length: count }, (_, i) => table + '_' + String(i + 3).padStart(3, '0') + 'E')
const income = brackets('B25118', 11)
const rent = brackets('B25056', 24)
const variables = ['NAME', ...Object.values(fields), ...income, ...rent]
type RecordRow = Record<string, string | null>
export type LiveArea = Row & { geoid: string }
export type LiveGroup = { rows: LiveArea[], matched: boolean }
export type StateChoice = { code: string, name: string }

async function request(key: string, signal: AbortSignal, state?: string, county?: string) {
  const params = new URLSearchParams({
    get: state ? variables.join(',') : 'NAME',
    for: county ? 'county subdivision:*' : state ? 'county:*' : 'state:*',
    key,
  })
  if (state) params.set('in', 'state:' + state + (county ? ' county:' + county : ''))
  try {
    const response = await fetch(endpoint + '?' + params, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
      cache: 'no-store', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
    })
    if (!response.ok) throw Error()
    const data: unknown = await response.json()
    if (!Array.isArray(data) || data.length < 2 || !Array.isArray(data[0])) throw Error()
    const header: string[] = data[0]
    const required = state ? [...variables, 'state', 'county'] : ['NAME', 'state']
    if (county) required.push('county subdivision')
    if (!required.every(k => header.includes(k))) throw Error()
    return data.slice(1).map((values): RecordRow => {
      if (!Array.isArray(values) || values.length !== header.length) throw Error()
      return Object.fromEntries(header.map((k, i) => [k, values[i]]))
    })
  } catch {
    // A network exception or API response may contain the submitted URL.
    throw Error('Census did not return usable data. Check your key and connection, then retry.')
  }
}

export async function liveStates(key: string, signal: AbortSignal): Promise<StateChoice[]> {
  const rows = await request(key, signal)
  return rows.map(r => {
    if (!r.NAME || !r.state || !/^\d{2}$/.test(r.state)) throw Error('Invalid state list.')
    return { name: r.NAME, code: r.state }
  }).sort((a, b) => a.name.localeCompare(b.name))
}

function parseRecord(raw: RecordRow, state: string, county?: string): LiveArea {
  const subdivision = raw['county subdivision'] ?? ''
  if (!raw.NAME || raw.state !== state || !/^\d{3}$/.test(raw.county ?? '') ||
      (county && (county !== raw.county || !/^\d{5}$/.test(subdivision)))) {
    throw Error('The Census response did not match the selected geography.')
  }
  // Missing codes must not masquerade as zero. Model validity checks suppress
  // results that depend on them. Observed zero is a legitimate count.
  const value = (field: string) => {
    const x = raw[field]
    return x && /^\d+$/.test(x) ? Number(x) : NaN
  }
  const counts = Object.fromEntries(Object.entries(fields).map(([key, f]) => [key, value(f)])) as
    Record<keyof typeof fields, number>
  const fips = state + raw.county
  return {
    ...counts, name: raw.NAME.split(',')[0], fips, geoid: fips + subdivision,
    income: income.map(value), rent: rent.map(value),
    hardCost: NaN, costSource: 'unavailable', areaKm2: NaN, allStops: null, stops: null,
    oldUnits: NaN, oldBuilt: NaN, ruralShare: NaN,
  }
}

export async function liveAreas(key: string, signal: AbortSignal, state: string, county?: string): Promise<LiveGroup> {
  const raw = await request(key, signal, state, county)
  const rows = raw.map(r => parseRecord(r, state, county)).sort((a,b) => a.name.localeCompare(b.name))
  if (new Set(rows.map(r => r.geoid)).size !== rows.length) throw Error('Repeated geography in Census data.')
  if (state !== '42') return { rows, matched: false }
  const pa = await loadJSON<PA>('pa.json', signal).catch(() => null)
  if (!pa) return { rows, matched: false }
  const index = new Map(pa.counties.map(r => [r.fips, r]))
  if ((!county && index.size !== rows.length) || rows.some(r => !index.has(r.fips))) {
    throw Error('The live county list differs from the Pennsylvania snapshot.')
  }
  const combined = rows.map(row => {
    // Subdivisions inherit county coverage and permit costs, as in the local drill-down.
    const { hardCost, costSource, stops, areaKm2, allStops } = index.get(row.fips)!
    return { ...row, hardCost, costSource, stops, areaKm2, allStops }
  })
  return { rows: combined, matched: true }
}

export function liveResults({ rows, matched }: LiveGroup) {
  const results = analyze(rows)
  if (!matched) {
    results.tod = null
    results.fees = null
  }
  return results
}
