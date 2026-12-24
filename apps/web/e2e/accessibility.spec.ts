import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { PAGE_CASES } from './pages.ts'

const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

for (const page of PAGE_CASES) {
  test(`${page.path} has no serious or critical WCAG 2.2 AA violations`, async ({
    page: browser,
  }) => {
    const response = await browser.goto(page.path)
    expect(response?.status()).toBe(200)
    await expect(browser.locator('h1')).toBeVisible()
    const results = await new AxeBuilder({ page: browser }).withTags(WCAG_22_AA).analyze()
    const blocking = results.violations
      .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
      .map(
        (violation) =>
          `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(', ')}`,
      )
    expect(blocking).toEqual([])
  })
}
