// Live data for any state, adapted from Chloe Alimurong's December 9 prototype
// (main.js at 0330191): the user supplies a Census key and the browser requests
// the 2019–23 ACS, the 2014–18 ACS backtest and 2020 Census rural shares for the
// chosen state. Census TIGERweb supplies county and tract outlines with land
// area, and the USDOT National Transit Map supplies rail stops. Neither needs a
// key. Permit costs come from the pinned national table in national-costs.json.
// The Pennsylvania snapshot stays the reproducible benchmark.
import { geoArea, geoBounds, geoContains } from 'd3-geo'
import type { Feature, FeatureCollection, Geometry } from 'geojson'
import { loadJSON, type Area, type Local, type Source } from './data'
import { analyze, constants, lossMix, losses, regionOf, relativeRisk } from './model'

export const endpoints = {
  acs: 'https://api.census.gov/data/2023/acs/acs5',
  acsOld: 'https://api.census.gov/data/2018/acs/acs5',
  dhc: 'https://api.census.gov/data/2020/dec/dhc',
  tiger: 'https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_ACS2023/MapServer',
  ntm:
    'https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/' +
    'NTAD_National_Transit_Map_Stops/FeatureServer/0',
}
// The complete field request fits within the Census API's 50-variable limit.
const fields = {
  units: 'B25001_001E',
  built2020: 'B25034_002E',
  p25: 'B25076_001E',
  p50: 'B25077_001E',
  p75: 'B25078_001E',
  ownUnits: 'B25081_001E',
  withMort: 'B25081_002E',
  occupiedUnits: 'B25032_001E',
  renterUnits: 'B25032_013E',
  ownDet: 'B25032_003E',
  ownAtt: 'B25032_004E',
  sfDet: 'B25024_002E',
  sfAtt: 'B25024_003E',
}
const brackets = (table: string, count: number) =>
  Array.from({ length: count }, (_, i) => table + '_' + String(i + 3).padStart(3, '0') + 'E')
const income = brackets('B25118', 11)
const rent = brackets('B25056', 24)
export const variables = ['NAME', ...Object.values(fields), ...income, ...rent]
// Home ages and types for the loss-risk adjustment, requested separately to stay under 50 variables.
const series = (table: string) => Array.from({ length: 10 }, (_, i) => table + '_' + String(i + 2).padStart(3, '0') + 'E')
export const mixVariables = [...series('B25034'), ...series('B25024')]
export function mixOf(raw: Raw | undefined) {
  if (!raw) return null
  const values = mixVariables.map((f) => count(raw[f]))
  return lossMix(values.slice(0, 10), values.slice(10))
}
export type Population = { fields: string[]; counties: Record<string, number[]>; source: Source }
const regionCodes: Record<string, string> = { Northeast: '1', Midwest: '2', South: '3', West: '4' }
type Raw = Record<string, string | null>
export type StateChoice = { code: string; name: string }
export type Station = [number, number]
export type Costs = {
  fields: string[]
  counties: Record<string, (string | number | null)[]>
  states: Record<string, number | null>
  national: number
  source: Source
}
export type Dataset = {
  code: string
  name: string
  live: boolean
  counties: Area[]
  sources: Source[]
  reference: ReturnType<typeof analyze>
  shape?: FeatureCollection | null
  stations?: Station[]
  notes?: string[]
  local?: (row: Area, signal: AbortSignal) => Promise<Local>
}

const fail = () => Error('Census did not return usable data. Check your key and connection, then retry.')

async function getJSON(url: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  })
  if (!response.ok) throw Error()
  return response.json()
}

// Census answers a bad key with an HTML page and no CORS header, which the
// browser reports as a network error. Never echo the URL, since it holds the key.
export async function census(base: string, get: string[], geo: string, within: string, key: string, signal: AbortSignal) {
  const params = new URLSearchParams({ get: get.join(','), for: geo, key })
  if (within) params.set('in', within)
  try {
    const data = await getJSON(base + '?' + params, signal)
    if (!Array.isArray(data) || data.length < 1 || !Array.isArray(data[0])) throw Error()
    const header = data[0] as string[]
    if (!get.every((k) => header.includes(k))) throw Error()
    return data.slice(1).map((values): Raw => {
      if (!Array.isArray(values) || values.length !== header.length) throw Error()
      return Object.fromEntries(header.map((k, i) => [k, values[i]]))
    })
  } catch {
    if (signal.aborted) throw Error('Cancelled')
    throw fail()
  }
}

// ArcGIS services page their results and can report an error with HTTP 200.
async function arcgis(layer: string, query: Record<string, string>, signal: AbortSignal, page = 2000) {
  const features: Feature[] = []
  for (let offset = 0; offset < 200_000; ) {
    const params = new URLSearchParams({
      ...query,
      resultOffset: String(offset),
      resultRecordCount: String(page),
    })
    const body = (await getJSON(layer + '/query?' + params, signal)) as {
      error?: unknown
      features?: Feature[]
      exceededTransferLimit?: boolean
      properties?: { exceededTransferLimit?: boolean }
    }
    if (body.error || !Array.isArray(body.features)) throw Error('Map service unavailable. Retry later.')
    features.push(...body.features)
    offset += body.features.length
    // Keep paging when the service says it stopped early, or when a full page
    // arrived, since some GeoJSON responses omit the flag.
    const more = body.exceededTransferLimit || body.properties?.exceededTransferLimit || body.features.length === page
    if (!more || !body.features.length) return features
  }
  throw Error('Map service returned too many records.')
}

export async function liveStates(key: string, signal: AbortSignal): Promise<StateChoice[]> {
  const rows = await census(endpoints.acs, ['NAME'], 'state:*', '', key, signal)
  return rows
    .map((r) => {
      if (!r.NAME || !r.state || !/^\d{2}$/.test(r.state)) throw Error('Invalid state list.')
      return { name: r.NAME, code: r.state }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
}

// Missing codes must not masquerade as zero. Model validity checks withhold
// results that depend on them. Observed zero is a legitimate count.
const count = (x: string | null | undefined) => (x && /^\d+$/.test(x) ? Number(x) : NaN)
// The 2023 ACS separates name parts with semicolons; earlier releases used commas.
export const shortName = (name: string) => name.split(/[;,]/)[0].trim()

export function parseACS(raw: Raw) {
  const counts = Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, count(raw[f])])) as Record<
    keyof typeof fields,
    number
  >
  const geo = (raw.state ?? '') + (raw.county ?? '') + (raw.tract ?? raw['county subdivision'] ?? '')
  return {
    ...counts,
    geo,
    name: shortName(raw.NAME ?? ''),
    income: income.map((f) => count(raw[f])),
    rent: rent.map((f) => count(raw[f])),
    stops: null,
    allStops: null,
    areaKm2: NaN,
    oldUnits: NaN,
    oldBuilt: NaN,
    ruralShare: NaN,
  }
}

/** Same rule as dwellers/local.py: an area needs housing stock and usable distributions. */
export function missingInputs(row: Area) {
  const missing: string[] = []
  for (const k of [...Object.keys(fields), 'income', 'rent'] as const) {
    const v = row[k as keyof Area] as number | number[]
    if (Array.isArray(v) ? v.some(Number.isNaN) : Number.isNaN(v)) missing.push(k)
  }
  const empty = (x: number | number[]) => !(Array.isArray(x) ? x.reduce((a, b) => a + b, 0) : x)
  if (!missing.includes('units') && empty(row.units)) missing.push('housing units')
  if (!missing.includes('occupiedUnits') && empty(row.occupiedUnits)) missing.push('occupied units')
  if (!missing.includes('rent') && empty(row.rent)) missing.push('cash rent observations')
  if (!missing.includes('income') && empty(row.income)) missing.push('owner income observations')
  return missing
}

export function costFor(fips: string, costs: Costs) {
  const row = costs.counties[fips]
  const stateCost = costs.states[fips.slice(0, 2)] ?? null
  if (row) {
    const r = Object.fromEntries(costs.fields.map((k, i) => [k, row[i]]))
    return {
      hardCost: r.hardCost as number,
      costSource: r.costSource as string,
      bpsUnits: r.bpsUnits as number,
      bpsMultifamily: r.bpsMultifamily as number,
      bpsMultifamilyCost: r.bpsMultifamilyCost as number | null,
      bpsAllCost: r.bpsAllCost as number | null,
      bpsStateCost: (r.bpsStateCost as number | null) ?? NaN,
    }
  }
  // No permits under this code in 2021–25. Use the state, then the nation.
  return {
    hardCost: stateCost ?? costs.national,
    costSource: stateCost ? 'state' : 'national',
    bpsUnits: 0,
    bpsMultifamily: 0,
    bpsMultifamilyCost: null,
    bpsAllCost: null,
    bpsStateCost: stateCost ?? NaN,
  }
}

/** D3 expects clockwise exteriors. ArcGIS GeoJSON can arrive in either order. */
export function orient<T extends Feature>(feature: T): T {
  if (!feature.geometry || geoArea(feature) <= 2 * Math.PI) return feature
  const g = feature.geometry as Geometry
  const flip = (rings: number[][][]) => rings.map((r) => [...r].reverse())
  const geometry =
    g.type === 'Polygon'
      ? { ...g, coordinates: flip(g.coordinates) }
      : g.type === 'MultiPolygon'
        ? { ...g, coordinates: g.coordinates.map(flip) }
        : g
  return { ...feature, geometry }
}

// Same station rules as dwellers/geo.py. Rail means tram, subway or rail (GTFS
// 0, 1, 2). Skip entrances and nodes, collapse station parents within a feed,
// then merge locations within the station radius.
type Stop = {
  feed_id: string
  stop_id: string
  parent_station: string | null
  location_type: string | null
  stop_type: string | null
  stop_lon: number
  stop_lat: number
}
export const isRail = (s: Stop) => (s.stop_type ?? '').split(';').some((t) => ['0', '1', '2'].includes(t.trim()))
function near(a: Station, b: Station, metres: number) {
  const dx = (a[0] - b[0]) * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180)
  return (Math.hypot(dx, a[1] - b[1]) * Math.PI * 6_371_000) / 180 <= metres
}
export function stations(rows: Stop[], metres = constants.stationRadius.value): Station[] {
  const byStation = new Map<string, [boolean, number, number]>()
  for (const r of rows) {
    if (!isRail(r) || ['2', '3', '4'].includes(String(r.location_type ?? ''))) continue
    const key = r.feed_id + '|' + (r.parent_station || r.stop_id)
    const priority: [boolean, number, number] = [String(r.location_type ?? '') !== '1', r.stop_lon, r.stop_lat]
    const old = byStation.get(key)
    if (!old || compare(priority, old) < 0) byStation.set(key, priority)
  }
  const points = [...byStation.values()]
    .map(([, x, y]) => [x, y] as Station)
    .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const result: Station[] = []
  for (const p of points) if (!result.some((old) => near(p, old, metres))) result.push(p)
  return result
}
function compare(a: [boolean, number, number], b: [boolean, number, number]) {
  return Number(a[0]) - Number(b[0]) || a[1] - b[1] || a[2] - b[2]
}

export function assign(points: Station[], features: Feature[]) {
  const boxes = features.map((f) => ({ id: String(f.id), f, box: geoBounds(f) }))
  const counts = new Map<string, number>(boxes.map((b) => [b.id, 0]))
  const located = new Map<string, Station[]>(boxes.map((b) => [b.id, []]))
  for (const p of points) {
    const hit = boxes.find(({ f, box: [[w, s], [e, n]] }) => {
      const inLon = w <= e ? w <= p[0] && p[0] <= e : p[0] >= w || p[0] <= e
      return inLon && s <= p[1] && p[1] <= n && geoContains(f, p)
    })
    if (hit) {
      counts.set(hit.id, counts.get(hit.id)! + 1)
      located.get(hit.id)!.push(p)
    }
  }
  return { counts, located }
}

export async function railStops(shape: FeatureCollection, signal: AbortSignal) {
  const [[w, s], [e, n]] = geoBounds(shape)
  // Alaska crosses the 180th meridian, so split its envelope in two.
  const boxes = w <= e ? [[w, s, e, n]] : [[w, s, 180, n], [-180, s, e, n]]
  const rows: Stop[] = []
  for (const box of boxes) {
    const features = await arcgis(
      endpoints.ntm,
      {
        where: "stop_type LIKE '%0%' OR stop_type LIKE '%1%' OR stop_type LIKE '%2%'",
        geometry: box.map((v) => v.toFixed(4)).join(','),
        geometryType: 'esriGeometryEnvelope',
        inSR: '4326',
        spatialRel: 'esriSpatialRelIntersects',
        outFields: 'feed_id,stop_id,parent_station,location_type,stop_type,stop_lon,stop_lat',
        returnGeometry: 'false',
        f: 'json',
      },
      signal,
    )
    rows.push(...features.map((f) => (f as unknown as { attributes: Stop }).attributes))
  }
  return stations(rows)
}

const today = () => new Date().toISOString().slice(0, 10)
function liveSources(costs: Costs, people: Population | null): Source[] {
  const accessed = today()
  const census = 'U.S. Census Bureau, public domain federal data'
  return [
    {
      name: 'American Community Survey 5-year API',
      url: endpoints.acs,
      vintage: '2019–2023',
      accessed,
      terms: census + '. This product uses the Census Bureau Data API but is not endorsed or certified by the Census Bureau.',
      notes: 'Requested live with your key. Same tables and fields as the Pennsylvania snapshot. Census can revise releases.',
    },
    {
      name: 'Historical American Community Survey API',
      url: endpoints.acsOld,
      vintage: '2014–2018',
      accessed,
      terms: census,
      notes: 'Housing stock and homes built since 2014 for the baseline check. Counties whose codes changed after 2018 have no check.',
    },
    {
      name: '2020 Census Demographic and Housing Characteristics API',
      url: endpoints.dhc,
      vintage: '2020 Census',
      accessed,
      terms: census,
      notes: 'Rural population (P2) divided by total population, for the rural and urban split. Connecticut planning regions have no 2020 county match.',
    },
    {
      name: 'U.S. Census Bureau · TIGERweb counties and tracts',
      url: endpoints.tiger,
      vintage: 'ACS 2023',
      accessed,
      terms: 'U.S. public domain',
      notes: 'Land area (AREALAND, excluding water) and outlines generalized to about 50 m for counties and 10 m for tracts. Stations are assigned to these outlines, so a station within metres of a boundary can fall on the other side.',
    },
    {
      name: 'USDOT Bureau of Transportation Statistics · National Transit Map Stops',
      url: endpoints.ntm,
      vintage: 'Current service',
      accessed,
      terms: 'Creative Commons Attribution 3.0 United States',
      notes: 'Rail records only (GTFS 0, 1, 2), with the Pennsylvania station rules. Outside Pennsylvania a county with no rail record counts as zero stations, so missing feeds understate transit gains.',
    },
    {
      name: 'American Housing Survey, Components of Inventory Change',
      url: losses.source,
      vintage: '2015–2017',
      accessed: '2026-12-17',
      terms: 'U.S. Department of Housing and Urban Development, public domain federal data',
      notes: 'Regional net loss rates, adjusted by each county\'s ACS mix of home ages and types (B25034, B25024) against its region\'s.',
    },
    { ...costs.source, accessed: costs.source.accessed },
    ...(people ? [people.source] : []),
  ]
}

export function populationFor(fips: string, people: Population | null) {
  const v = people?.counties[fips]
  if (!v) return { pop2020: null, pop2023: null, pop2025: null }
  const at = (k: string) => v[people!.fields.indexOf(k)] ?? null
  return { pop2020: at('pop2020'), pop2023: at('pop2023'), pop2025: at('pop2025') }
}

export function countyOutlines(code: string, signal: AbortSignal) {
  return arcgis(
    endpoints.tiger + '/82',
    {
      where: `STATE='${code}'`,
      outFields: 'GEOID,AREALAND',
      returnGeometry: 'true',
      outSR: '4326',
      maxAllowableOffset: '0.0005',
      geometryPrecision: '5',
      f: 'geojson',
    },
    signal,
    500,
  )
}

export async function loadState(key: string, state: StateChoice, signal: AbortSignal): Promise<Dataset> {
  const within = 'state:' + state.code
  const region = regionOf(state.code)
  const [current, old, dhc, outline, costs, mix, regional, people] = await Promise.all([
    census(endpoints.acs, variables, 'county:*', within, key, signal),
    census(endpoints.acsOld, ['B25001_001E', 'B25034_002E'], 'county:*', within, key, signal).catch(() => []),
    census(endpoints.dhc, ['P2_001N', 'P2_003N'], 'county:*', within, key, signal).catch(() => []),
    countyOutlines(state.code, signal),
    loadJSON<Costs>('national-costs.json', signal),
    census(endpoints.acs, mixVariables, 'county:*', within, key, signal).catch(() => []),
    region
      ? census(endpoints.acs, mixVariables, 'region:' + regionCodes[region], '', key, signal).catch(() => [])
      : Promise.resolve([] as Raw[]),
    loadJSON<Population>('national-population.json', signal).catch(() => null),
  ])
  if (!current.length) throw fail()
  const mixBy = new Map(mix.map((r) => [(r.state ?? '') + (r.county ?? ''), mixOf(r)]))
  const regionMix = mixOf(regional[0])
  const shape: FeatureCollection = {
    type: 'FeatureCollection',
    features: outline.map((f) => orient({ ...f, id: String(f.properties?.GEOID) })),
  }
  const land = new Map(outline.map((f) => [String(f.properties?.GEOID), Number(f.properties?.AREALAND)]))
  const oldBy = new Map(old.map((r) => [(r.state ?? '') + (r.county ?? ''), r]))
  const ruralBy = new Map(dhc.map((r) => [(r.state ?? '') + (r.county ?? ''), r]))
  const notes: string[] = []
  let points: Station[] = []
  try {
    points = shape.features.length ? await railStops(shape, signal) : []
  } catch {
    if (signal.aborted) throw Error('Cancelled')
    notes.push('The National Transit Map did not respond, so transit density is unavailable.')
  }
  const transit = notes.length ? null : assign(points, shape.features)
  const counties = current
    .map((raw): Area => {
      const { geo, ...row } = parseACS(raw)
      const fips = geo
      if (raw.state !== state.code || !/^\d{5}$/.test(fips)) throw Error('Unexpected Census geography.')
      const before = oldBy.get(fips)
      const rural = ruralBy.get(fips)
      const total = count(rural?.P2_001N)
      return {
        ...row,
        ...costFor(fips, costs),
        fips,
        areaKm2: land.has(fips) ? land.get(fips)! / 1e6 : NaN,
        stops: transit ? (transit.counts.get(fips) ?? null) : null,
        stations: transit?.located.get(fips) ?? [],
        oldUnits: count(before?.B25001_001E),
        oldBuilt: count(before?.B25034_002E),
        ruralShare: total ? count(rural?.P2_003N) / total : NaN,
        lossRisk: relativeRisk(mixBy.get(fips) ?? null, regionMix),
        ...populationFor(fips, people),
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))
  if (new Set(counties.map((r) => r.fips)).size !== counties.length) throw Error('Repeated county in Census data.')
  const unmatched = counties.filter((r) => !land.has(r.fips)).length
  if (unmatched) notes.push(`${unmatched} counties have no TIGERweb outline, so their transit coverage is unknown.`)
  if (!regionMix || counties.some((r) => r.lossRisk == null))
    notes.push('Some home age and type data did not load, so those counties use the regional loss rate without a local adjustment.')
  if (!people) notes.push('Population estimates did not load, so every county uses the recent building pace.')
  const noCheck = counties.filter((r) => Number.isNaN(r.oldUnits)).length
  if (noCheck) notes.push(`${noCheck} counties have no 2014–18 match, so the baseline check leaves them out.`)
  return {
    code: state.code,
    name: state.name,
    live: true,
    counties,
    sources: liveSources(costs, people),
    reference: analyze(counties),
    shape,
    stations: points,
    notes,
    local: (row, s) => loadLocal(key, row, s),
  }
}

export async function loadLocal(key: string, county: Area, signal: AbortSignal): Promise<Local> {
  const st = county.fips.slice(0, 2),
    co = county.fips.slice(2)
  const within = `state:${st} county:${co}`
  const [tractRows, placeRows, outline] = await Promise.all([
    census(endpoints.acs, variables, 'tract:*', within, key, signal),
    census(endpoints.acs, variables, 'county subdivision:*', within, key, signal),
    arcgis(
      endpoints.tiger + '/8',
      {
        where: `STATE='${st}' AND COUNTY='${co}'`,
        outFields: 'GEOID,AREALAND',
        returnGeometry: 'true',
        outSR: '4326',
        maxAllowableOffset: '0.0001',
        geometryPrecision: '5',
        orderByFields: 'GEOID',
        f: 'geojson',
      },
      signal,
      1000,
    ),
  ])
  const features = outline
    .filter((f) => Number(f.properties?.AREALAND) > 0) // water-only tracts have no homes
    .map((f) => orient({ ...f, id: String(f.properties?.GEOID) }))
  const located = county.stops == null ? null : assign(county.stations ?? [], features).counts
  const land = new Map(features.map((f) => [String(f.id), Number(f.properties?.AREALAND) / 1e6]))
  const geometry: FeatureCollection = {
    type: 'FeatureCollection',
    features: features.map((f) => ({
      ...f,
      properties: { stops: located ? (located.get(String(f.id)) ?? 0) : null, areaKm2: land.get(String(f.id)) },
    })),
  }
  const area = (raw: Raw): Area => {
    const { geo, ...row } = parseACS(raw)
    const full: Area = {
      ...county,
      ...row,
      geoid: geo,
      fips: county.fips,
      stops: located && geo.length === 11 ? (located.get(geo) ?? 0) : geo.length === 11 ? null : county.stops,
      areaKm2: geo.length === 11 ? (land.get(geo) ?? 0) : county.areaKm2,
      allStops: null,
      oldUnits: 0,
      oldBuilt: 0,
    }
    const missing = missingInputs(full)
    return missing.length ? { ...full, unavailable: true, missing } : full
  }
  return {
    county: county.fips,
    geometry,
    tracts: tractRows.map(area).sort((a, b) => a.geoid!.localeCompare(b.geoid!)),
    places: placeRows.map(area).sort((a, b) => a.name.localeCompare(b.name)),
  }
}
