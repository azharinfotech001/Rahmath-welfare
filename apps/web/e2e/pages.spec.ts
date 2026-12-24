import { expect, test, type Page } from '@playwright/test'
import { PAGE_CASES, type PageCase } from './pages.ts'

/** Opens a page and fails unless it is the real page: status 200 and one visible h1. */
async function openPage(browser: Page, page: PageCase) {
  const response = await browser.goto(page.path)
  expect(response?.status()).toBe(200)
  await expect(browser.locator('h1')).toHaveCount(1)
  await expect(browser.locator('h1')).toBeVisible()
}

for (const page of PAGE_CASES) {
  test(`${page.path} renders in ${page.htmlLang} with its title and no console errors`, async ({
    page: browser,
  }) => {
    const problems: string[] = []
    browser.on('console', (message) => {
      if (message.type() === 'error') problems.push(message.text())
    })
    browser.on('pageerror', (error) => problems.push(error.message))

    await openPage(browser, page)
    await expect(browser.locator('html')).toHaveAttribute('lang', page.htmlLang)
    await expect(browser.locator('html')).toHaveAttribute('dir', page.dir)
    await expect(browser).toHaveTitle(page.title)
    // Wait until the page has hydrated and gone quiet, so late errors are caught too.
    await browser.waitForLoadState('networkidle')
    // A CSP violation shows up as a console error, so this also proves the nonce works.
    expect(problems).toEqual([])
  })

  test(`${page.path} does not scroll sideways`, async ({ page: browser }) => {
    await openPage(browser, page)
    const overflow = await browser.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
}
