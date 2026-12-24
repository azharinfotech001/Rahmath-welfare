import { expect, test } from '@playwright/test'

test('the root redirects to a language', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/en$/)
})

test('the home page offers the four calls to action', async ({ page }) => {
  await page.goto('/en')
  const main = page.getByRole('main')
  await expect(main.getByRole('link', { name: 'Become a Member' })).toHaveAttribute(
    'href',
    '/en/register',
  )
  await expect(main.getByRole('link', { name: 'Member Login' })).toHaveAttribute(
    'href',
    '/en/login',
  )
  await expect(main.getByRole('link', { name: 'Apply for Bila Sudi Qarz' })).toHaveAttribute(
    'href',
    '/en/bila-sudi-qarz',
  )
  await expect(main.getByRole('link', { name: 'Learn About Our Mission' })).toHaveAttribute(
    'href',
    '/en/mission',
  )
})

test('unconfirmed facts are labelled, never invented', async ({ page }) => {
  await page.goto('/en/contact')
  await expect(page.locator('[data-placeholder="true"]')).toHaveCount(5)
  await expect(page.getByRole('main')).not.toContainText('@')
})

test('registration and login say they are not open and show no form', async ({ page }) => {
  for (const path of ['/en/register', '/en/login']) {
    await page.goto(path)
    await expect(page.getByRole('note')).toContainText('Not open yet')
    await expect(page.locator('form, input')).toHaveCount(0)
  }
})

test('the language links keep the reader on the same page', async ({ page }) => {
  await page.goto('/en/faq')
  await page
    .getByRole('navigation', { name: 'Language' })
    .getByRole('link', { name: 'اردو' })
    .click()
  await expect(page).toHaveURL(/\/ur\/faq$/)
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.getByRole('note').first()).toBeVisible()
})

test('the skip link moves focus to the main content', async ({ page }) => {
  await page.goto('/en/about')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Skip to main content' })
  await expect(skip).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
})

test('the current page is marked in the main navigation', async ({ page, isMobile }) => {
  await page.goto('/en/mission')
  const nav = page.getByRole('navigation', { name: 'Main' })
  if (isMobile) {
    const menu = nav.getByRole('button', { name: 'Menu' })
    await expect(menu).toHaveAttribute('aria-expanded', 'false')
    await menu.click()
    await expect(menu).toHaveAttribute('aria-expanded', 'true')
  }
  await expect(nav.getByRole('link', { name: 'Our mission' })).toHaveAttribute(
    'aria-current',
    'page',
  )
})

test('an unknown page answers 404 in the reader’s language', async ({ page }) => {
  const response = await page.goto('/ur/no-such-page')
  expect(response?.status()).toBe(404)
  await expect(page.locator('html')).toHaveAttribute('lang', 'ur-IN')
  await expect(page.locator('h1')).toHaveCount(1)
})
