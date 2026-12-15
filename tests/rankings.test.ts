import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { countyLists, rank, rentBand, equationHomes } from '../src/Rankings'
import { defaults } from '../src/model'
import type { PA } from '../src/data'

const { counties } = JSON.parse(readFileSync('public/pa.json', 'utf8')) as PA
const rate = (v: number) => (v > 0 && v < 0.01 ? '<0.01' : v.toFixed(2))

test('county rates use the local housing stock and can be reproduced from the displayed equation', () => {
  for (const s of ['adu', 'fees', 'tod'] as const) {
    const { homes, rate: perThousand } = countyLists(counties, defaults, s)
    expect(homes).toHaveLength(s === 'tod' ? 54 : 67)
    expect(homes[0].r.fips).toBe(s === 'adu' ? '42091' : '42101')
    expect(perThousand[0].r.fips).toBe(s === 'tod' ? '42101' : '42029')
    for (const row of homes) {
      expect(row.rate).toBeCloseTo((1000 * row.homes) / row.r.units, 10)
      const shown = Number(equationHomes(row).replaceAll(',', ''))
      expect(rate((shown * 1000) / row.r.units)).toBe(rate(row.rate))
    }
  }
})

test('zeroes share a competition rank and missing transit records have no rank', () => {
  const lists = countyLists(counties, defaults, 'tod')
  for (const k of ['homes', 'rate'] as const) {
    const zeros = lists[k].filter((row) => row[k] === 0)
    expect(zeros).toHaveLength(46)
    expect(zeros.every((row) => rank(row, k, lists[k]) === 9)).toBe(true)
    expect(lists[k].every((row) => row.r.stops !== null)).toBe(true)
  }
})

test('the contract rent band includes all cash rents below $1,000 and excludes unknowns', () => {
  const rents = counties.map(rentBand)
  expect(rents.reduce((s, r) => s + (r?.cash ?? 0), 0)).toBe(1518775)
  expect(rents.reduce((s, r) => s + (r?.below ?? 0), 0)).toBe(808464)
  const rent = Array(24).fill(0)
  expect(rentBand({ ...counties[0], rent })).toBeNull()
  rent[16] = 3
  rent[17] = 7
  expect(rentBand({ ...counties[0], rent })).toEqual({ cash: 10, below: 3 })
  rent[0] = -1
  expect(rentBand({ ...counties[0], rent })).toBeNull()
})
