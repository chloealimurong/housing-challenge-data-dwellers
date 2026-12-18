// Calls the real public services. Skipped unless LIVE_SERVICES=1, so ordinary
// test runs stay offline. CI runs it after the offline suite; the Census part
// also needs CENSUS_API_KEY, which is read from the environment and never printed.
import { expect, test } from 'vitest'
import { countyOutlines, loadLocal, loadState, orient, railStops } from '../src/national'

const live = process.env.LIVE_SERVICES === '1'
const key = process.env.CENSUS_API_KEY ?? ''
const signal = () => AbortSignal.timeout(120000)
// loadJSON reads ./national-costs.json relative to the page; serve it from disk here.
const realFetch = globalThis.fetch
globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
  if (url === './national-costs.json' || url === './national-population.json') {
    const { readFile } = await import('node:fs/promises')
    return new Response(await readFile('public' + url.slice(1)), { headers: { 'content-type': 'application/json' } })
  }
  return realFetch(url, init)
}) as typeof fetch

test.skipIf(!live)('TIGERweb and the National Transit Map answer for Delaware without a key', async () => {
  const outlines = await countyOutlines('10', signal())
  expect(outlines.map((f) => f.properties?.GEOID).sort()).toEqual(['10001', '10003', '10005'])
  expect(outlines.every((f) => Number(f.properties?.AREALAND) > 1e8)).toBe(true)
  const stations = await railStops({ type: 'FeatureCollection', features: outlines.map((f) => orient(f)) }, signal())
  expect(stations.length).toBeGreaterThan(0)
}, 180000)

test.skipIf(!live || !key)('a real Census key opens Delaware with every scenario and New Castle tracts', async () => {
  const data = await loadState(key, { code: '10', name: 'Delaware' }, signal())
  expect(data.counties).toHaveLength(3)
  for (const s of ['baseline', 'adu', 'fees', 'tod'] as const) expect(data.reference[s], s).not.toBeNull()
  expect(data.counties.every((r) => r.areaKm2 > 0 && r.hardCost > 0 && r.ruralShare >= 0)).toBe(true)
  const local = await loadLocal(key, data.counties.find((r) => r.fips === '10003')!, signal())
  expect(local.tracts.length).toBeGreaterThan(100)
  expect(local.geometry.features.length).toBeGreaterThan(100)
}, 300000)
