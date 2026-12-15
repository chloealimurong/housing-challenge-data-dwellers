import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import type { FeatureCollection } from 'geojson'
import { briefHTML } from '../src/Brief'
import { defaults } from '../src/model'
import { evaluate, type Area, type PA } from '../src/data'
import snapshot from '../public/pa.json'

const shape = JSON.parse(readFileSync('public/pa-counties.json', 'utf8')) as FeatureCollection
const pa = { ...(snapshot as unknown as PA), name: 'Pennsylvania', code: '42', live: false }
const rows = pa.counties as Area[]
const pages = (html: string) => html.match(/<section>/g)?.length

test('the brief reports the benchmark figures for Pennsylvania', () => {
  const html = briefHTML({ data: pa, rows, p: defaults, shape, mode: 'Team rule' })
  const r = evaluate(rows, defaults)
  expect(pages(html)).toBe(5)
  expect(html).toContain('Pennsylvania policy brief')
  expect(html).toContain('+' + Math.round(r.baseline!.net).toLocaleString('en-US') + ' net homes')
  for (const k of ['adu', 'fees', 'tod'] as const)
    expect(html).toContain('+' + Math.round(r[k]!.delta).toLocaleString('en-US') + ' extra homes')
  expect(html).toContain('Transit-oriented density adds the most homes in Pennsylvania')
  expect(html).toContain('54 of 67') // transit coverage
  expect(html.match(/<path /g)!.length).toBeGreaterThanOrEqual(67 * 3)
  expect(html).not.toMatch(/NaN|undefined/)
})

test('any state, partial coverage, changed inputs and a missing map stay readable', () => {
  const live = { ...pa, name: 'Delaware & <Test>', code: '10', live: true, notes: ['1 counties have no 2014–18 match.'] }
  const three = rows.slice(0, 3).map((r, i) => ({ ...r, fips: '1000' + (2 * i + 1), p25: i ? r.p25 : NaN }))
  const html = briefHTML({ data: live, rows: three, p: { ...defaults, uptake: 0.03 }, shape: null, mode: 'Team rule' })
  expect(pages(html)).toBe(5)
  expect(html).toContain('Delaware &amp; &lt;Test&gt; policy brief')
  expect(html).not.toContain('<Test>')
  expect(html).toContain('2 of 3 counties have the inputs')
  expect(html).toContain('Changed assumptions: ')
  expect(html).toContain('County outlines were unavailable')
  expect(html).toContain('Live Census request')
  expect(html).toContain('1 counties have no 2014–18 match.')
  expect(html).not.toMatch(/NaN|undefined/)
})
