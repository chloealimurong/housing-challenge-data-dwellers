import { test, expect, type Page } from '@playwright/test'
import { access, readFile } from 'node:fs/promises'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const pick = (page: Page) => page.getByLabel('Compare county')
const first = (page: Page, metric: string) => page.locator('[data-metric="' + metric + '"] .rank-row').first()

test('county rankings change with the denominator and assumptions', async ({ page }) => {
  await page.goto('/#counties')
  await expect(page.locator('#county-list tbody tr')).toHaveCount(67)
  await expect(first(page, 'homes')).toContainText('Montgomery')
  await expect(first(page, 'homes').locator('strong')).toHaveText('304')
  await expect(first(page, 'rate')).toContainText('Chester')
  await expect(first(page, 'rate').locator('strong')).toHaveText('1.28')
  await page.getByLabel('Order counties').selectOption('rate')
  await expect(page.locator('#county-list tbody tr').first()).toContainText('Chester')
  await pick(page).selectOption('42025')
  await expect(page.locator('.rank-equation')).toHaveText('4.70 homes ÷ 34,299 × 1,000 ≈ 0.14')
  await first(page, 'rate').click()
  await expect(pick(page)).toHaveValue('42029')
  await expect(page.locator('.rank-focus')).toContainText('269')
  await button(page, 'Adjust assumptions').click()
  await page.locator('#uptake').press('End')
  await button(page, 'View results').click()
  await expect(first(page, 'homes').locator('strong')).toHaveText('607')
  await button(page, 'Reset all assumptions').click()
  await expect(first(page, 'homes').locator('strong')).toHaveText('304')
  await button(page, 'Fee reduction').click()
  await expect(first(page, 'homes')).toContainText('Philadelphia')
  await expect(first(page, 'rate')).toContainText('Chester')
  await button(page, 'Explore tracts').click()
  await expect(page.getByLabel('County', { exact: true })).toHaveValue('42101')
  const detail = await access('public/local/42101.json').then(
    () => true,
    () => false,
  )
  if (detail) await expect(page.getByLabel('Tract or county subdivision')).toBeVisible()
  else await expect(page.locator('.banner')).toContainText('Local data unavailable')
})

test('transit distinguishes observed zeros, missing records and covered gains on the map and in exports', async ({
  page,
}) => {
  await page.goto('/#counties')
  await button(page, 'Transit density').click()
  await button(page, 'Map rates').click()
  await expect(page.locator('.rank-coverage')).toContainText('13 with no records')
  await expect(page.locator('#county-list tbody tr').filter({ hasText: 'No estimate' })).toHaveCount(13)
  await expect(page.locator('.rent-row').first()).toContainText('40.9%')
  await expect(page.locator('.rent-row').last()).toContainText('53.2%')
  await expect(page.locator('.map-foot')).toContainText('13 unavailable')
  await pick(page).selectOption('42009')
  await expect(page.locator('.no-rank')).toContainText('No estimate')
  await pick(page).selectOption('42023')
  await expect(page.locator('.rank-focus')).toContainText('Rank 9 of 54')
  await expect(page.locator('.rank-focus')).toContainText('0.00')
  await button(page, 'Export report').click()
  for (const ext of ['CSV', 'SVG', 'PNG']) {
    const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Download ' + ext).click()])
    const data = await readFile(await file.path())
    if (ext === 'CSV') expect(data.toString()).toContain('Additional per 1000 homes')
    if (ext === 'SVG') expect(data.toString()).toContain('per 1,000 homes')
    if (ext === 'PNG') expect(data.subarray(1, 4).toString()).toBe('PNG')
  }
})

test('county comparison and both map layers fit narrow and wide viewports', async ({ page }) => {
  await page.goto('/#counties')
  await button(page, 'Transit density').click()
  for (const width of [320, 390, 768, 900, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    for (const name of ['Map rates', 'Map totals']) {
      await button(page, name).click()
      await expect(page.locator('#impact-map')).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    }
  }
})
