import { existsSync, readFileSync } from 'node:fs'
import { afterEach, expect, test, vi } from 'vitest'
import type { FeatureCollection } from 'geojson'
import {
  costFor,
  endpoints,
  liveStates,
  loadLocal,
  loadState,
  missingInputs,
  shortName,
  stations,
  mixVariables,
  variables,
  type Costs,
} from '../src/national'
import { analyze, backtest } from '../src/model'
import type { Area } from '../src/data'
import snapshot from '../public/pa.json'

const signal = new AbortController().signal
const key = 'mock value & not a real key'
const pa = snapshot.counties as Area[]
const outlines = JSON.parse(readFileSync('public/pa-counties.json', 'utf8')) as FeatureCollection
const costs = JSON.parse(readFileSync('public/national-costs.json', 'utf8')) as Costs
const fields: Record<string, keyof Area> = {
  B25001_001E: 'units', B25034_002E: 'built2020', B25076_001E: 'p25', B25077_001E: 'p50',
  B25078_001E: 'p75', B25081_001E: 'ownUnits', B25081_002E: 'withMort', B25032_001E: 'occupiedUnits',
  B25032_013E: 'renterUnits', B25032_003E: 'ownDet', B25032_004E: 'ownAtt', B25024_002E: 'sfDet',
  B25024_003E: 'sfAtt',
}
const bracket = (t: string, i: number) => t + '_' + String(i + 3).padStart(3, '0') + 'E'

function acsRecord(r: Area, geo: Record<string, string>, changes: Record<string, string> = {}) {
  const values: Record<string, string> = { NAME: r.name + ', Pennsylvania', ...geo }
  for (const [v, k] of Object.entries(fields)) values[v] = String(r[k])
  r.income.forEach((x, i) => (values[bracket('B25118', i)] = String(x)))
  r.rent.forEach((x, i) => (values[bracket('B25056', i)] = String(x)))
  return { ...values, ...changes }
}
// ACS geographic columns may appear in any order after the requested fields.
const table = (records: Record<string, string>[]) => {
  const header = Object.keys(records[0]).reverse()
  return Response.json([header, ...records.map((r) => header.map((h) => r[h] ?? null))])
}

type Options = { changes?: Record<string, Record<string, string>>; old?: Area[]; costs?: Costs }
function router(o: Options = {}) {
  const calls: string[] = []
  const fetch = vi.fn(async (url: string) => {
    calls.push(url)
    if (url === './national-costs.json') return Response.json(o.costs ?? costs)
    if (url === './national-population.json')
      return existsSync('public/national-population.json')
        ? Response.json(JSON.parse(readFileSync('public/national-population.json', 'utf8')))
        : new Response('missing', { status: 404 })
    const u = new URL(url)
    if (u.href.startsWith(endpoints.acs + '?')) {
      if (u.searchParams.get('for') === 'state:*') return table([{ NAME: 'Pennsylvania', state: '42' }])
      const mixRecord = (age?: number[] | null, type?: number[] | null) =>
        Object.fromEntries(mixVariables.map((v, i) => [v, String((i < 10 ? age : type)?.[i % 10] ?? '-666666666')]))
      if (u.searchParams.get('get')!.startsWith(mixVariables[0])) {
        if (u.searchParams.get('for')!.startsWith('region:')) {
          const region = (snapshot as { lossRegion?: { ageMix: number[]; typeMix: number[] } }).lossRegion
          return table([{ ...mixRecord(region?.ageMix, region?.typeMix), region: '1' }])
        }
        return table(pa.map((r) => ({ ...mixRecord(r.ageMix, r.typeMix), state: '42', county: r.fips.slice(2) })))
      }
      return table(pa.map((r) => acsRecord(r, { state: '42', county: r.fips.slice(2) }, o.changes?.[r.fips])))
    }
    if (u.href.startsWith(endpoints.acsOld + '?'))
      return table(
        (o.old ?? pa).map((r) => ({
          B25001_001E: String(r.oldUnits),
          B25034_002E: String(r.oldBuilt),
          state: '42',
          county: r.fips.slice(2),
        })),
      )
    if (u.href.startsWith(endpoints.dhc + '?'))
      return table(
        pa.map((r) => ({
          P2_001N: '1000000',
          P2_003N: String(Math.round(r.ruralShare * 1e6)),
          state: '42',
          county: r.fips.slice(2),
        })),
      )
    if (u.href.startsWith(endpoints.tiger + '/82/query'))
      return Response.json({
        type: 'FeatureCollection',
        features: outlines.features.map((f) => {
          const r = pa.find((c) => c.fips === f.id)!
          return { ...f, id: undefined, properties: { GEOID: f.id, AREALAND: Math.round(r.areaKm2 * 1e6) } }
        }),
      })
    if (u.href.startsWith(endpoints.ntm + '/query')) {
      // One station record per saved Pennsylvania station, plus a bus stop and an entrance.
      const points = pa.flatMap((r) => (r as Area & { stations?: [number, number][] }).stations ?? [])
      const attributes = points.map(([x, y], i) => ({
        feed_id: 'f', stop_id: 's' + i, parent_station: null, location_type: '1', stop_type: '2',
        stop_lon: x, stop_lat: y,
      }))
      attributes.push({ ...attributes[0], stop_id: 'bus', stop_type: '3', location_type: '0' })
      attributes.push({ ...attributes[0], stop_id: 'door', location_type: '2' })
      return Response.json({ features: attributes.map((a) => ({ attributes: a })) })
    }
    throw Error('Unexpected request ' + url)
  })
  vi.stubGlobal('fetch', fetch)
  return { fetch, calls }
}

afterEach(() => vi.unstubAllGlobals())

test('state lookup sends the key only to Census and disables browser caching', async () => {
  const { fetch } = router()
  expect(await liveStates(key, signal)).toEqual([{ name: 'Pennsylvania', code: '42' }])
  const [url, options] = fetch.mock.calls[0] as unknown as [string, RequestInit]
  expect(new URL(url).origin).toBe('https://api.census.gov')
  expect(new URL(url).searchParams.get('key')).toBe(key)
  expect(options).toMatchObject({ cache: 'no-store', credentials: 'omit', redirect: 'error' })
})

test('a live Pennsylvania request reproduces the saved benchmark', async () => {
  const { calls } = router()
  const data = await loadState(key, { code: '42', name: 'Pennsylvania' }, signal)
  expect(data.counties).toHaveLength(67)
  const byFips = new Map(data.counties.map((r) => [r.fips, r]))
  for (const r of pa) {
    const live = byFips.get(r.fips)!
    for (const k of ['units', 'built2020', 'hardCost', 'costSource', 'bpsStateCost', 'oldUnits', 'oldBuilt'] as const)
      expect(live[k], r.fips + ' ' + k).toEqual(r[k])
    expect(live.areaKm2).toBeCloseTo(r.areaKm2, 6)
    expect(live.ruralShare).toBeCloseTo(r.ruralShare, 6)
    if (r.lossRisk != null) expect(live.lossRisk, r.fips + ' lossRisk').toBeCloseTo(r.lossRisk, 9)
    for (const k of ['pop2020', 'pop2023', 'pop2025'] as const) if (r[k] != null) expect(live[k]).toBe(r[k])
    expect(backtest(live)?.error).toBeCloseTo(backtest(r)!.error, 9)
  }
  const ref = analyze(pa)
  for (const s of ['baseline', 'adu', 'fees'] as const) {
    expect(data.reference[s]!.net).toBeCloseTo(ref[s]!.net, 6)
    expect(data.reference[s]!.low).toBeCloseTo(ref[s]!.low, 6)
    expect(data.reference[s]!.high).toBeCloseTo(ref[s]!.high, 6)
  }
  // Display outlines are coarser than Census polygons, so a few stations near
  // a county line can move. Station totals and the bus and entrance filters hold.
  const saved = pa.reduce((n, r) => n + (r.stops ?? 0), 0)
  expect(data.counties.reduce((n, r) => n + (r.stops ?? 0), 0)).toBe(data.stations!.length)
  expect(Math.abs(data.stations!.length - saved)).toBeLessThanOrEqual(3)
  expect(data.reference.tod!.delta).toBeGreaterThan(0)
  // Only Census requests carry the key. TIGERweb and the transit map need none.
  for (const url of calls) {
    const host = url.startsWith('http') ? new URL(url).hostname : ''
    if (host === 'api.census.gov') expect(new URL(url).searchParams.get('key')).toBe(key)
    else expect(url).not.toContain(encodeURIComponent(key).slice(0, 8))
  }
  const acsCall = new URL(calls.find((u) => u.startsWith(endpoints.acs + '?') && u.includes('county'))!)
  expect(acsCall.searchParams.get('get')!.split(',')).toEqual(variables)
  expect(variables.length).toBeLessThanOrEqual(50)
  const { local, ...plain } = data
  expect(typeof local).toBe('function')
  expect(JSON.stringify(plain)).not.toContain(key)
})

test('a county with suppressed Census cells leaves reforms partial, never empty or zero', async () => {
  router({ changes: { '42053': { B25076_001E: '-666666666', B25056_010E: '-666666666' } } })
  const data = await loadState(key, { code: '42', name: 'Pennsylvania' }, signal)
  const forest = data.counties.find((r) => r.fips === '42053')!
  expect(forest.p25).toBeNaN()
  expect(data.reference.baseline!.covered).toBe(67)
  expect(data.reference.adu!.covered).toBe(66)
  expect(data.reference.fees!.covered).toBe(66)
  expect(data.reference.adu!.total).toBe(67)
})

test('changed county codes leave the backtest out and permit costs fall back to the state', async () => {
  // As in Connecticut (planning regions from 2022) and Alaska (Chugach, 2019),
  // the 2014–18 survey has no row for a current code.
  const smaller = { ...costs, counties: { ...costs.counties } }
  delete smaller.counties['42001']
  router({ old: pa.filter((r) => r.fips !== '42001'), costs: smaller })
  const data = await loadState(key, { code: '42', name: 'Pennsylvania' }, signal)
  const adams = data.counties.find((r) => r.fips === '42001')!
  expect(adams.oldUnits).toBeNaN()
  expect(backtest(adams)).toBeNull()
  expect(adams.costSource).toBe('state')
  expect(adams.hardCost).toBe(costs.states['42'])
  expect(data.notes!.join(' ')).toContain('1 counties have no 2014–18 match')
  expect(data.reference.baseline).not.toBeNull()
})

test('permit cost table matches the Pennsylvania snapshot and covers every state', () => {
  for (const r of pa) {
    const c = costFor(r.fips, costs)
    expect(c.hardCost).toBe(r.hardCost)
    expect(c.costSource).toBe(r.costSource)
  }
  expect(Object.keys(costs.states)).toHaveLength(51)
  expect(costFor('09110', costs).costSource).toBe('multifamily') // Connecticut planning region
  expect(costFor('72001', costs)).toMatchObject({ costSource: 'national', hardCost: costs.national })
})

test('station rules keep rail, skip entrances, collapse parents and merge nearby platforms', () => {
  const stop = (id: string, x: number, y: number, extra = {}) => ({
    feed_id: 'f', stop_id: id, parent_station: null, location_type: '0', stop_type: '1',
    stop_lon: x, stop_lat: y, ...extra,
  })
  const result = stations([
    stop('a', -75, 40, { location_type: '1' }),
    stop('a1', -75.0001, 40, { parent_station: 'a' }), // platform of a
    stop('b', -75.0005, 40), // about 43 m away: merged
    stop('c', -75.01, 40), // about 850 m away: kept
    stop('bus', -75.02, 40, { stop_type: '3' }),
    stop('gate', -75.03, 40, { location_type: '2' }),
    stop('mixed', -75.04, 40, { stop_type: '3;0' }),
  ])
  expect(result).toHaveLength(3)
  // As in dwellers/geo.py, sort west to east and keep the first of each nearby group.
  expect(result.map(([x]) => x)).toEqual([-75.04, -75.01, -75.0005])
})

test('Alaska splits the transit request at the 180th meridian', async () => {
  const ntm: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url === './national-costs.json') return Response.json(costs)
      const u = new URL(url)
      if (u.href.startsWith(endpoints.acs + '?'))
        return table([acsRecord(pa[0], { state: '02', county: '016' }, { NAME: 'Aleutians West Census Area, Alaska' })])
      if (u.href.startsWith(endpoints.tiger))
        return Response.json({
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              properties: { GEOID: '02016', AREALAND: 1e9 },
              geometry: {
                type: 'MultiPolygon',
                coordinates: [
                  [[[172, 52], [172, 53], [179, 53], [179, 52], [172, 52]]],
                  [[[-179, 51], [-179, 52], [-170, 52], [-170, 51], [-179, 51]]],
                ],
              },
            },
          ],
        })
      if (u.href.startsWith(endpoints.ntm)) {
        ntm.push(u.searchParams.get('geometry')!)
        return Response.json({ features: [] })
      }
      return table([{ state: '02', county: '016' }])
    }),
  )
  const data = await loadState(key, { code: '02', name: 'Alaska' }, signal)
  expect(ntm).toHaveLength(2)
  expect(ntm.some((g) => g.includes('180.0000'))).toBe(true)
  expect(data.counties[0]).toMatchObject({ fips: '02016', name: 'Aleutians West Census Area', stops: 0 })
})

test('local tracts parse 2023 names, flag missing inputs and count their own stations', async () => {
  const county = { ...pa.find((r) => r.fips === '42101')!, stations: [[-75.16, 39.95]] as [number, number][], stops: 1 }
  const tract = (code: string, name: string, changes = {}) =>
    acsRecord(county, { state: '42', county: '101', tract: code }, { NAME: name, ...changes })
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const u = new URL(url)
      if (u.href.startsWith(endpoints.acs + '?') && u.searchParams.get('for') === 'tract:*')
        return table([
          tract('000100', 'Census Tract 1; Philadelphia County; Pennsylvania'),
          tract('000200', 'Census Tract 2; Philadelphia County; Pennsylvania', { B25001_001E: '0' }),
        ])
      if (u.href.startsWith(endpoints.acs + '?'))
        return table([
          acsRecord(county, { state: '42', county: '101', 'county subdivision': '60000' }, {
            NAME: 'Philadelphia city; Philadelphia County; Pennsylvania',
          }),
        ])
      const square = (x: number) => [[[x, 39.9], [x, 40], [x + 0.1, 40], [x + 0.1, 39.9], [x, 39.9]]]
      return Response.json({
        type: 'FeatureCollection',
        features: [
          { type: 'Feature', properties: { GEOID: '42101000100', AREALAND: 2e6 }, geometry: { type: 'Polygon', coordinates: square(-75.2) } },
          { type: 'Feature', properties: { GEOID: '42101000200', AREALAND: 1e6 }, geometry: { type: 'Polygon', coordinates: square(-75.0) } },
          { type: 'Feature', properties: { GEOID: '42101980000', AREALAND: 0 }, geometry: { type: 'Polygon', coordinates: square(-74.8) } },
        ],
      })
    }),
  )
  const local = await loadLocal(key, county, signal)
  expect(local.tracts.map((t) => [t.geoid, t.name, t.stops, t.areaKm2])).toEqual([
    ['42101000100', 'Census Tract 1', 1, 2],
    ['42101000200', 'Census Tract 2', 0, 1],
  ])
  expect(local.tracts[1].unavailable).toBe(true)
  expect(local.tracts[1].missing).toContain('housing units')
  expect(local.places[0]).toMatchObject({ geoid: '4210160000', name: 'Philadelphia city', stops: 1 })
  expect(local.geometry.features).toHaveLength(2) // the water-only tract has no homes
})

test('names split on either delimiter and missing inputs name the fields', () => {
  expect(shortName('Census Tract 9900; Erie County; Pennsylvania')).toBe('Census Tract 9900')
  expect(shortName('Adams County, Pennsylvania')).toBe('Adams County')
  expect(missingInputs({ ...pa[0], p50: NaN, rent: pa[0].rent.map(() => 0) })).toEqual(['p50', 'cash rent observations'])
})

test('a refused key yields a plain message without the request address', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch https://api.census.gov/?key=x')))
  await expect(liveStates(key, signal)).rejects.toThrow(/^Census did not return usable data/)
})
