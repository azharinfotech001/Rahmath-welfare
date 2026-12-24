import { expect, test } from '@playwright/test'

// The site URL the build was made with (playwright.config.ts and CI set the same value).
const SITE = 'http://localhost:3100'

test('the sitemap lists all 42 pages with hreflang alternates', async ({ request }) => {
  const xml = await (await request.get('/sitemap.xml')).text()
  expect(xml.match(/<loc>/g)).toHaveLength(42)
  expect(xml).toContain('hreflang="ur-IN"')
  expect(xml).toContain('hreflang="x-default"')
})

test('robots.txt blocks crawling while the site is not indexable', async ({ request }) => {
  const text = await (await request.get('/robots.txt')).text()
  expect(text).toMatch(/^Disallow: \/$/m)
  expect(text).not.toMatch(/^Sitemap:/m)
})

test('pages have a description, a canonical URL and noindex before launch', async ({ page }) => {
  await page.goto('/te/bila-sudi-qarz')
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.+/)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    `${SITE}/te/bila-sudi-qarz`,
  )
  await expect(page.locator('link[rel="alternate"][hreflang="ur-IN"]')).toHaveAttribute(
    'href',
    `${SITE}/ur/bila-sudi-qarz`,
  )
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'te_IN')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow')
})

test('pages share a preview image that the server actually serves', async ({ page, request }) => {
  await page.goto('/ur/faq')
  const image = await page.locator('meta[property="og:image"]').getAttribute('content')
  expect(image).toMatch(new RegExp(`^${SITE}/opengraph-image`))

  const response = await request.get(image ?? '')
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toBe('image/png')
})

test('pages declare an icon that the server serves, so browsers do not request a missing favicon', async ({
  page,
  request,
}) => {
  await page.goto('/en')
  const href = await page.locator('link[rel="icon"]').first().getAttribute('href')
  expect(href).toMatch(/^\/icon\.svg/)
  const response = await request.get(href ?? '')
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toContain('image/svg+xml')
})
