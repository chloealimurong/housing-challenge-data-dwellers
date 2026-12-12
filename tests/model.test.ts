import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { analyze, backtest, breakdown, exposure, payment, shareAbove, transitCoverage, valueShare, type Row, type Params } from '../src/model'

const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
const pa = read('public/pa.json') as { counties: Row[]; reference: unknown }
const county = (id: string) => pa.counties.find(r => r.fips === id)!
const philly = county('42101')
const cases: { fips: string[]; params: Params; results: unknown; detail: unknown; history: unknown }[] =
  read('tests/fixtures/interactive.json')

// Compare every endpoint, sorted driver, source-coverage count and intermediate
// quantity. An absolute tolerance of 1e-7 homes is far below display precision.
function parity(value: unknown, reference: unknown) {
  if (typeof reference === 'number') {
    expect(value).toBeCloseTo(reference, 7)
  } else if (reference !== null && typeof reference === 'object') {
    const actual = value as Record<string, unknown>
    expect(Object.keys(actual).sort()).toEqual(Object.keys(reference).sort())
    for (const [k, v] of Object.entries(reference)) parity(actual[k], v)
  } else expect(value).toBe(reference)
}

test('full statewide calculation agrees with Python', () => {
  const results = analyze(pa.counties)
  parity(results, pa.reference)
  expect(results.tod?.covered).toBe(54)
  expect(results.tod?.total).toBe(67)
  for (const key of ['baseline', 'fees', 'adu', 'tod'] as const) {
    const sum = pa.counties.reduce((s, row) => s + (breakdown(row)[key] ?? 0), 0)
    expect(key === 'baseline' ? results[key]?.net : results[key]?.delta).toBeCloseTo(sum, 7)
  }
})

for (const sample of cases) {
  test('interactive Python fixture ' + sample.fips.join(', '), () => {
    const rows = sample.fips.map(county)
    parity(analyze(rows, sample.params), sample.results)
    parity(breakdown(rows[0], sample.params), sample.detail)
    parity(backtest(rows[0], sample.params), sample.history)
  })
}

test('distinguish reported zero, no input and unusable distributions', () => {
  expect(analyze([{ ...philly, stops: null }]).tod).toBeNull()
  expect(analyze([{ ...philly, stops: 0 }]).tod?.delta).toBe(0)
  expect(analyze([{ ...philly, rent: [] }]).fees).toBeNull()
  expect(analyze([{ ...philly, ownDet: NaN }]).adu).toBeNull()
  expect(analyze([{ ...philly, sfAtt: -666666666 }]).tod).toBeNull()
  expect(analyze([]).baseline).toBeNull()
  expect(breakdown({ ...philly, withMort: 0 }).pctMort).toBe(0)
  expect(breakdown({ ...philly, built2020: 0 }).baseline).toBeLessThan(0)
  expect(() => analyze([philly], { occupancy: 0 })).toThrow(RangeError)
  expect(() => analyze([philly], { feeCut: -1 })).toThrow(RangeError)
})

test('test formulas at their boundaries', () => {
  expect(exposure(2023, 2020)).toBe(1.6)
  expect(payment(1200, 0, 1)).toBe(100)
  expect(valueShare(100, 200, 400, 200)).toBe(0.5)
  expect(shareAbove([1, 3], [0, 100, 200], 50)).toBe(.875)
  expect(transitCoverage(0, 10, .5)).toBe(0)
  expect(transitCoverage(100, 0, .5)).toBeNull()
  const result = analyze([philly], { uptake: 0, todRedev: 0, feeCut: 0 })
  for (const scenario of Object.values(result)) expect(scenario?.delta).toBe(0)
})
