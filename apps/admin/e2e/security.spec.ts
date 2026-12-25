import { expect, test } from '@playwright/test'

test('every page carries the security headers and is never indexed or cached', async ({
  request,
}) => {
  const response = await request.get('/sign-in')
  expect(response.status()).toBe(200)
  const headers = response.headers()
  const policy = headers['content-security-policy'] ?? ''
  expect(policy).toMatch(/script-src [^;]*'nonce-[A-Za-z0-9+/=]+'/)
  expect(policy).toContain("connect-src 'self'")
  expect(policy).toContain("frame-ancestors 'none'")
  expect(policy).toContain("form-action 'self'")
  expect(headers['x-robots-tag']).toContain('noindex')
  expect(headers['cache-control']).toContain('no-store')
  expect(headers['x-powered-by']).toBeUndefined()
})

test('robots.txt keeps crawlers out', async ({ request }) => {
  const response = await request.get('/robots.txt')
  expect(await response.text()).toMatch(/Disallow: \/\s*$/m)
})

test('a signed-out visit to a staff page goes to sign-in and shows no staff data', async ({
  page,
}) => {
  await page.goto('/staff')
  await expect(page).toHaveURL(/\/sign-in\?next=%2Fstaff$/)
  await expect(page.getByRole('heading', { name: 'Staff sign-in' })).toBeVisible()
  await expect(page.getByText('DEMO')).toHaveCount(0)
})

test('a return address on another site is ignored', async ({ page }) => {
  await page.goto('/sign-in?next=https://evil.example/')
  await expect(page.locator('input[name="next"]')).toHaveValue('/')
})
