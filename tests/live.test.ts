import { afterEach, expect, test, vi } from 'vitest'
import { liveAreas, liveResults, liveStates } from '../src/liveData'
import { analyze } from '../src/model'
import type { Area } from '../src/data'
import snapshot from '../public/pa.json'

const signal = new AbortController().signal
const key = 'mock value & not a real key'
const pa = snapshot.counties[0] as Area
const cells: Record<string, number> = {
  B25001_001E: pa.units, B25034_002E: pa.built2020, B25076_001E: pa.p25,
  B25077_001E: pa.p50, B25078_001E: pa.p75, B25081_001E: pa.ownUnits,
  B25081_002E: pa.withMort, B25032_001E: pa.occupiedUnits, B25032_013E: pa.renterUnits,
  B25032_003E: pa.ownDet, B25032_004E: pa.ownAtt, B25024_002E: pa.sfDet, B25024_003E: pa.sfAtt,
}
for (const [table, counts] of [['B25118', pa.income], ['B25056', pa.rent]] as const)
  counts.forEach((n, i) => cells[table + '_' + String(i + 3).padStart(3, '0') + 'E'] = n)

function mockRecord(state: string, subdivision = false, changes: Record<string, string | null> = {}) {
  const values = {
    ...Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, String(v)])),
    NAME: subdivision ? 'Example borough, Adams County, Pennsylvania' : 'Example County, State',
    state, county: pa.fips.slice(2), ...(subdivision && { 'county subdivision': '00116' }), ...changes,
  }
  // ACS geographic columns may appear in a different order from the request.
  return Response.json([Object.keys(values).reverse(), Object.values(values).reverse()])
}

afterEach(() => vi.unstubAllGlobals())

test('state lookup sends a key only to Census and disables browser caching', async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json([['NAME', 'state'], ['Pennsylvania', '42']]))
  vi.stubGlobal('fetch', fetch)
  expect(await liveStates(key, signal)).toEqual([{ name: 'Pennsylvania', code: '42' }])
  const [url, options] = fetch.mock.calls[0]
  expect(new URL(url).origin).toBe('https://api.census.gov')
  expect(new URL(url).searchParams.get('key')).toBe(key)
  expect(options).toMatchObject({ cache: 'no-store', credentials: 'omit', redirect: 'error' })
})

test('PA county joins exact cost and stations and reproduces the snapshot calculation', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(mockRecord('42'))
    .mockResolvedValueOnce(Response.json({ counties: [pa] }))
  vi.stubGlobal('fetch', fetch)
  const group = await liveAreas(key, signal, '42')
  expect(group.matched).toBe(true)
  expect(liveResults(group)).toEqual(analyze([pa]))
  const query = new URL(fetch.mock.calls[0][0]).searchParams
  expect(query.get('for')).toBe('county:*')
  expect(query.get('in')).toBe('state:42')
  const vars = query.get('get')!.split(',')
  expect(vars.length).toBeLessThanOrEqual(50)
  expect(vars.sort()).toEqual(['NAME', ...Object.keys(cells)].sort())
  expect(fetch.mock.calls[1][0]).toBe('./pa.json')
  expect(JSON.stringify(group)).not.toContain(key)
})

test('county subdivision joins on the parent FIPS and keeps the full local identifier', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(mockRecord('42', true))
    .mockResolvedValueOnce(Response.json({ counties: [pa] }))
  vi.stubGlobal('fetch', fetch)
  const group = await liveAreas(key, signal, '42', pa.fips.slice(2))
  const query = new URL(fetch.mock.calls[0][0]).searchParams
  expect(query.get('for')).toBe('county subdivision:*')
  expect(query.get('in')).toBe('state:42 county:' + pa.fips.slice(2))
  expect(group.rows[0]).toMatchObject({ geoid: pa.fips + '00116', name: 'Example borough', hardCost: pa.hardCost })
})

test('exploration keeps real zeros, suppresses absent values and never borrows PA data', async () => {
  const fetch = vi.fn().mockResolvedValue(mockRecord('36', false,
    { B25076_001E: '-666666666', B25081_002E: '0', B25034_002E: '0' }))
  vi.stubGlobal('fetch', fetch)
  const group = await liveAreas(key, signal, '36')
  const result = liveResults(group)
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(group.rows[0].withMort).toBe(0)
  expect(result.baseline!.net).toBeLessThan(0)
  expect(result.adu).toBeNull()
  expect(result.tod).toBeNull()
  expect(result.fees).toBeNull()
})

test('a missing PA snapshot still permits baseline and ADU comparisons', async () => {
  const fetch = vi.fn().mockResolvedValueOnce(mockRecord('42'))
    .mockResolvedValueOnce(new Response('missing', { status: 404 }))
  vi.stubGlobal('fetch', fetch)
  const results = liveResults(await liveAreas(key, signal, '42'))
  expect(results.baseline).toBeTruthy()
  expect(results.adu).toBeTruthy()
  expect(results.fees).toBeNull()
  expect(results.tod).toBeNull()
})

test('request failures do not echo the request URL or key', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network failure with ' + key)))
  await expect(liveStates(key, signal)).rejects.toThrow(/^Census did not return usable data\. Check your key and connection, then retry\.$/)
})

test('wrong geography cannot be labeled as the selected area', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(mockRecord('42')))
  await expect(liveAreas(key, signal, '36')).rejects.toThrow('selected geography')
})
