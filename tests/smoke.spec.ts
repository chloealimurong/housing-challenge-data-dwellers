import { pathToFileURL } from 'node:url'
import { test, expect, type Page } from '@playwright/test'
import { readFile, access, mkdir, writeFile } from 'node:fs/promises'

import snapshot from '../public/pa.json'

// Headline figures come from the saved Python reference, so a data rebuild
// cannot leave the browser checks behind.
const reference = snapshot.reference as unknown as Record<string, { net: number; delta: number }>
const signed = (x: number) => (x > 0 ? '+' : '') + x.toLocaleString('en-US', { maximumFractionDigits: 0 })
const netOf = (k: string) => signed(reference[k].net)
const scenario = (page: Page, k: string) => page.locator('[data-scenario="' + k + '"]')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const county = (page: Page) => page.getByLabel('County', { exact: true })
const layers = (page: Page) => page.getByLabel('Map layer')
async function download(page: Page, ext: string) {
  const [file] = await Promise.all([
    page.waitForEvent('download', { timeout: 8000 }),
    button(page, 'Download ' + ext).click(),
  ])
  expect(file.suggestedFilename()).toMatch(new RegExp('[.]' + ext.toLowerCase() + '$'))
  return readFile(await file.path())
}

test('every policy, both scales, sensitivity, ranking reversals and reset', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('[data-area]')).toHaveCount(67)
  for (const [id, net] of Object.entries({
    baseline: netOf('baseline'),
    adu: netOf('adu'),
    fees: netOf('fees'),
    tod: netOf('tod'),
  })) {
    const row = scenario(page, id)
    await row.click()
    await expect(row.locator('b')).toHaveText(net)
    await expect(row).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.driver').first()).toBeVisible()
    await expect(page.locator('.limits')).toContainText('What this cannot tell you')
  }
  await button(page, 'Above baseline').click()
  await expect(scenario(page, 'tod')).toContainText('+10,593')
  await expect(page.locator('.map-foot')).toContainText('13 unavailable')
  await button(page, 'Adjust assumptions').click()
  await page.locator('#todMiles').press('Home')
  await expect(page.locator('.preview')).toContainText('+4,300')
  await page.locator('#todRedev').press('Home')
  await button(page, 'View results').click()
  await expect(scenario(page, 'tod').locator('b')).toHaveText('+2,150')
  await expect(scenario(page, 'fees').locator('b')).toHaveText(signed(reference.fees.delta))
  await button(page, 'Custom assumptions').click()
  await page.getByRole('dialog').getByText('ADUs', { exact: true }).click()
  await page.locator('#uptake').press('ArrowRight')
  await page.locator('#uptake').press('ArrowRight')
  await button(page, 'View results').click()
  await expect(scenario(page, 'adu').locator('b')).toHaveText('+2,685')
  await button(page, 'Reset all assumptions').click()
  await expect(scenario(page, 'tod').locator('b')).toHaveText('+10,593')
})

test('reports contain inputs, sources, all scenarios and renderable map files', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#impact-map')).toBeVisible()
  await button(page, 'Export report').click()
  const csv = (await download(page, 'CSV')).toString()
  expect(csv.match(/^"County",/gm)).toHaveLength(67 * 4)
  expect(csv.match(/^"State",/gm)).toHaveLength(4)
  expect(csv).toContain('Additional ADU uptake')
  expect(csv).toContain('https://')
  expect(csv).toContain('Partial transit coverage')
  const svg = (await download(page, 'SVG')).toString()
  expect(svg).toContain('Pennsylvania · ADUs')
  expect(svg).toContain('Bureau of Transportation Statistics')
  expect(svg).toContain('ADU construction cost')
  expect(
    await page.evaluate(
      (text) =>
        new DOMParser().parseFromString(text, 'image/svg+xml').querySelector('parsererror')?.textContent ??
        null,
      svg,
    ),
  ).toBeNull()
  const png = await download(page, 'PNG')
  expect(png.subarray(1, 4).toString()).toBe('PNG')
  expect(png.readUInt32BE(16)).toBe(2520)
  expect(png.length).toBeGreaterThan(50000)
})

test('map and table, data quality, comparison county and cost alternatives', async ({ page }) => {
  await page.goto('/')
  for (const k of ['stops', 'rate', 'error', 'cost', 'homes']) {
    await layers(page).selectOption(k)
    await expect(page.locator('.legend span').first()).toBeVisible()
  }
  await button(page, 'Zoom in').click()
  await expect(page.locator('g.view')).toHaveAttribute('transform', /scale\(1.5\)/)
  await button(page, 'Reset zoom').click()
  await button(page, 'Table view').click()
  await expect(page.locator('.geo-table tbody tr')).toHaveCount(67)
  await page.getByRole('button', { name: 'Carbon County' }).click()
  await scenario(page, 'fees').click()
  await expect(page.locator('.math-side')).toContainText('County · all types')
  await button(page, 'Adjust assumptions').click()
  await page.getByLabel('Permit cost fallback').selectOption('state')
  await button(page, 'View results').click()
  await expect(page.locator('.math-side')).toContainText('Alternate proxy')
  await county(page).selectOption('42023')
  await expect(page.locator('.math-side')).toContainText('State · 5+ units')
  await button(page, 'Above baseline').click()
  await expect(scenario(page, 'adu').locator('b')).toHaveText('+0.01')
  await scenario(page, 'tod').click()
  if (
    await access('public/local/42023.json').then(
      () => true,
      () => false,
    )
  ) {
    await expect(page.locator('.crumb')).toContainText('Cameron County')
    await expect(page.locator('.legend span')).toHaveCount(1)
  }
  await expect(scenario(page, 'tod').locator('b')).not.toHaveText('—')
  await county(page).selectOption('42009')
  await expect(scenario(page, 'tod').locator('b')).toHaveText('—')
  await expect(page.locator('.banner')).toContainText('Statewide')
  await expect(page.getByText(/Missing inputs do not imply zero/)).toBeVisible()
})

test('county drill-down preserves statewide results and exports all Philadelphia tracts', async ({
  page,
}) => {
  const detail = await access('public/local/42101.json').then(
    () => true,
    () => false,
  )
  test.skip(!detail && !process.env.CI, 'Full detail test runs after make data')
  await page.goto('/')
  await scenario(page, 'tod').click()
  await button(page, 'Above baseline').click()
  await page.locator('[data-area="42101"]').click()
  await expect(scenario(page, 'tod').locator('b')).toHaveText('+8,138')
  await expect(page.locator('.banner')).toContainText(netOf('tod') + ' net')
  await expect(page.locator('.banner')).toContainText('+10,593 above baseline')
  const local = page.getByLabel('Tract or county subdivision')
  await expect(page.locator('[data-area]')).toHaveCount(408)
  await page.getByText(/Why don’t tract estimates/).click()
  await expect(page.getByText(/Use counties for statewide/)).toBeVisible()
  await local.selectOption('42101000101')
  await expect(page.locator('.compare')).toContainText('Tract')
  await button(page, 'Export report').click()
  const csv = (await download(page, 'CSV')).toString()
  expect(csv).toContain('Do not sum them to reproduce county results')
  expect(csv.match(/^"Tract",/gm)).toHaveLength(408 * 4)
  expect(csv.match(/^"Selection",/gm)).toHaveLength(4)
  await page.keyboard.press('Escape')
  await local.selectOption({ index: 1 })
  await expect(page.locator('.notice')).toBeVisible()
  await button(page, 'All counties').click()
  await expect(page.locator('[data-area]')).toHaveCount(67)
})

test('mobile review, exploratory ADU size, historical comparator and sources', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  const fits = async () =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await button(page, 'Adjust assumptions').click()
  await page.getByRole('checkbox', { name: /400 sq ft/ }).check()
  await button(page, 'View results').click()
  await expect(page.locator('.notice')).toContainText('Exploratory')
  await fits()
  await button(page, 'Restore the benchmark').click()
  await page.setViewportSize({ width: 320, height: 710 })
  await fits()
  expect(await page.locator('.math-flow').evaluate((el) => el.clientWidth >= el.scrollWidth)).toBe(true)
  await page.setViewportSize({ width: 390, height: 844 })
  await button(page, 'Baseline check').click()
  await expect(page.locator('.doc')).toContainText('4.86 percentage points')
  await expect(page.locator('.doc')).toContainText('4.69 percentage points')
  await page.getByLabel('County type').selectOption('Rural')
  await expect(page.locator('tbody tr')).toHaveCount(35)
  await fits()
  await button(page, 'Data & methods').click()
  await expect(page.locator('.doc')).toContainText('54 of 67')
  await page.locator('.doc summary').first().click()
  await expect(page.locator('.source a').first()).toHaveAttribute('href', /^https:/)
  await fits()
})

test('missing map, failed live connection and failed snapshot stay understandable', async ({ page }) => {
  await page.route('**/pa-counties.json', (r) => r.abort())
  await page.route('**/local/**', (r) => r.abort())
  await page.route('https://api.census.gov/**', (r) => r.abort())
  await page.goto('/')
  await expect(page.locator('.geo-table tbody tr')).toHaveCount(67)
  await county(page).selectOption('42023')
  await expect(page.locator('.banner')).toContainText('Local data unavailable')
  await button(page, 'Any state').click()
  await page.getByPlaceholder('Paste your key').fill('offline smoke test')
  await button(page, 'Connect to Census').click()
  await expect(page.getByRole('dialog')).toContainText('Census did not return usable data')
  await expect(page.getByPlaceholder('Paste your key')).toHaveValue('')
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0)
  await page.keyboard.press('Escape')
  await expect(scenario(page, 'baseline')).toBeVisible()
  await page.route('**/pa.json', (r) => r.abort())
  await page.reload()
  await expect(page.getByRole('heading')).toHaveText('Housing data unavailable')
})

test('portable file works without a server or network', async ({ page, context }) => {
  const file = 'output/submission/Pennsylvania-Explorer.html'
  const full = await access('public/local/42101.json').then(
    () => true,
    () => false,
  )
  test.skip(!full && !process.env.CI, 'Offline packaging is exercised after make data')
  await context.setOffline(true)
  const network: string[] = []
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) network.push(r.url())
  })
  await page.goto(pathToFileURL(file).href)
  await scenario(page, 'tod').click()
  await expect(page.locator('.math-side')).toContainText('76.8%')
  await county(page).selectOption('42101')
  await expect(page.locator('[data-area]')).toHaveCount(408)
  await expect(page.locator('.banner')).toContainText('58,430')
  await button(page, 'Export report').click()
  expect((await download(page, 'CSV')).toString()).toContain('42101000101')
  expect(network).toEqual([])
})

test('illustrative policy choices are reversible and do not stack hidden effects', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Adjust assumptions').click()
  await page.getByText('Try illustrative changes').click()
  const grant = page.getByLabel('Offer a $25,000 grant per ADU')
  await grant.check()
  await expect(page.locator('#subsidy')).toHaveValue('25000')
  await grant.uncheck()
  await expect(page.locator('#subsidy')).toHaveValue('0')
  await button(page, 'View results').click()
  await expect(scenario(page, 'adu')).toContainText('+1,790')
})

test('any state opens live with a key: scenarios, map, rankings and export', async ({ page }) => {
  const snapshot = JSON.parse(await readFile('public/pa.json', 'utf8'))
  const source = snapshot.counties.slice(0, 3)
  const codes = ['001', '003', '005']
  const cors = { 'access-control-allow-origin': '*' }
  const fields: Record<string, string> = {
    B25001_001E: 'units', B25034_002E: 'built2020', B25076_001E: 'p25', B25077_001E: 'p50',
    B25078_001E: 'p75', B25081_001E: 'ownUnits', B25081_002E: 'withMort', B25032_001E: 'occupiedUnits',
    B25032_013E: 'renterUnits', B25032_003E: 'ownDet', B25032_004E: 'ownAtt', B25024_002E: 'sfDet',
    B25024_003E: 'sfAtt',
  }
  const bracket = (t: string, i: number) => t + '_' + String(i + 3).padStart(3, '0') + 'E'
  const census: string[] = []
  await page.route('https://api.census.gov/**', (route) => {
    const url = new URL(route.request().url())
    census.push(url.searchParams.get('key') ?? '')
    const get = url.searchParams.get('get')!.split(',')
    if (url.searchParams.get('for') === 'state:*')
      return route.fulfill({ headers: cors, json: [['NAME', 'state'], ['Pennsylvania', '42'], ['Delaware', '10']] })
    const rows = source.map((r: Record<string, number | number[]>, i: number) => {
      const v: Record<string, string> = { NAME: ['Kent', 'New Castle', 'Sussex'][i] + ' County, Delaware' }
      for (const [k, f] of Object.entries(fields)) v[k] = String(r[f])
      ;(r.income as number[]).forEach((x, j) => (v[bracket('B25118', j)] = String(x)))
      ;(r.rent as number[]).forEach((x, j) => (v[bracket('B25056', j)] = String(x)))
      v.B25001_001E = String(r[url.pathname.includes('2018') ? 'oldUnits' : 'units'])
      v.B25034_002E = String(r[url.pathname.includes('2018') ? 'oldBuilt' : 'built2020'])
      v.P2_001N = '1000'
      v.P2_003N = String(i * 400)
      return [...get.map((k) => v[k]), '10', codes[i]]
    })
    return route.fulfill({ headers: cors, json: [[...get, 'state', 'county'], ...rows] })
  })
  await page.route('https://tigerweb.geo.census.gov/**', (route) =>
    route.fulfill({
      headers: cors,
      json: {
        type: 'FeatureCollection',
        features: codes.map((c, i) => ({
          type: 'Feature',
          properties: { GEOID: '10' + c, AREALAND: 1.5e9 },
          geometry: {
            type: 'Polygon',
            coordinates: [[[-75.8, 38.5 + i * 0.4], [-75.8, 38.9 + i * 0.4], [-75.2, 38.9 + i * 0.4], [-75.2, 38.5 + i * 0.4], [-75.8, 38.5 + i * 0.4]]],
          },
        })),
      },
    }),
  )
  await page.route('https://services.arcgis.com/**', (route) =>
    route.fulfill({
      headers: cors,
      json: { features: [{ attributes: { feed_id: 'f', stop_id: 'w', parent_station: null, location_type: '1', stop_type: '2', stop_lon: -75.55, stop_lat: 39.7 } }] },
    }),
  )
  await page.goto('/')
  await button(page, 'Any state').click()
  await page.getByPlaceholder('Paste your key').fill('smoke key')
  await button(page, 'Connect to Census').click()
  await page.getByLabel('State', { exact: true }).selectOption('10')
  await button(page, 'Open state').click()
  await expect(page.locator('[data-area]')).toHaveCount(3)
  await expect(page.locator('.subline')).toContainText('Delaware')
  for (const id of ['baseline', 'adu', 'tod', 'fees']) await expect(scenario(page, id).locator('b')).not.toHaveText('—')
  expect(census.every((k) => k === 'smoke key')).toBe(true)
  expect(await page.evaluate(() => localStorage.length + sessionStorage.length)).toBe(0)
  await button(page, 'County rankings').click()
  await expect(page.locator('#county-list tbody tr')).toHaveCount(3)
  await button(page, 'Export report').click()
  const csv = (await download(page, 'CSV')).toString()
  expect(csv).toContain('Delaware')
  expect(csv).not.toContain('smoke key')
  // The PDF brief opens for the same state and settings and prints to a real PDF.
  const [brief] = await Promise.all([page.waitForEvent('popup'), button(page, 'Open PDF brief').click()])
  await expect(brief.locator('section')).toHaveCount(5)
  await expect(brief.locator('header').first()).toContainText('Delaware policy brief')
  await expect(brief.locator('body')).not.toContainText('NaN')
  const pdf = await brief.pdf({ preferCSSPageSize: true })
  expect(pdf.subarray(0, 4).toString()).toBe('%PDF')
  expect(pdf.length).toBeGreaterThan(10000)
  await mkdir('output', { recursive: true })
  await writeFile('output/Delaware-brief-test.pdf', pdf)
})

test('the Pennsylvania benchmark brief prints with the saved figures', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('[data-area]')).toHaveCount(67)
  await button(page, 'Export report').click()
  const [brief] = await Promise.all([page.waitForEvent('popup'), button(page, 'Open PDF brief').click()])
  await expect(brief.locator('section')).toHaveCount(5)
  await expect(brief.locator('h1').first()).toHaveText('Transit-oriented density adds the most homes in Pennsylvania')
  await expect(brief.locator('body')).toContainText(netOf('baseline') + ' net homes')
  const pdf = await brief.pdf({ preferCSSPageSize: true })
  expect(pdf.subarray(0, 4).toString()).toBe('%PDF')
  await mkdir('output', { recursive: true })
  await writeFile('output/Pennsylvania-brief-test.pdf', pdf)
})
