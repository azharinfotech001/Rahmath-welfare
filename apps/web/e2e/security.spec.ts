import { expect, test } from '@playwright/test'

test('pages carry the security headers and a nonce-based CSP', async ({ request }) => {
  const response = await request.get('/en')
  const headers = response.headers()

  expect(headers['strict-transport-security']).toContain('max-age=63072000')
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['x-frame-options']).toBe('DENY')
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin')
  expect(headers['cross-origin-opener-policy']).toBe('same-origin')
  expect(headers['permissions-policy']).toContain('camera=()')
  expect(headers['x-powered-by']).toBeUndefined()

  const policy = headers['content-security-policy'] ?? ''
  expect(policy).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/)
  expect(policy).toContain("frame-ancestors 'none'")
  expect(policy).not.toContain('unsafe-inline')
  expect(policy).not.toContain('unsafe-eval')
})

test('every response gets a fresh nonce, and every script carries it', async ({ request }) => {
  const nonceOf = (policy: string | undefined) => /'nonce-([^']+)'/.exec(policy ?? '')?.[1]
  const first = await request.get('/en/faq')
  const second = await request.get('/en/faq')
  const nonce = nonceOf(first.headers()['content-security-policy'])

  expect(nonce).toBeTruthy()
  expect(nonce).not.toBe(nonceOf(second.headers()['content-security-policy']))
  const html = await first.text()
  const scripts = html.match(/<script\b[^>]*>/g) ?? []
  expect(scripts.length).toBeGreaterThan(0)
  for (const script of scripts) {
    expect(script).toContain(`nonce="${nonce}"`)
  }
})

test('no cookie is set, by the language redirect or by a page', async ({ request }) => {
  const redirect = await request.get('/', { maxRedirects: 0 })
  expect(redirect.status()).toBe(307)
  expect(redirect.headers()['set-cookie']).toBeUndefined()

  const page = await request.get('/ur')
  expect(page.status()).toBe(200)
  expect(page.headers()['set-cookie']).toBeUndefined()
})

const UNKNOWN_PAGES = [
  { path: '/en/nope', lang: 'en-IN', title: 'Page not found' },
  { path: '/ur/x.y', lang: 'ur-IN', title: 'صفحہ' },
  { path: '/te/about/more', lang: 'te-IN', title: 'పేజీ' },
]

for (const page of UNKNOWN_PAGES) {
  test(`${page.path} answers 404 with complete server HTML in its language, and the CSP`, async ({
    request,
  }) => {
    const response = await request.get(page.path, { maxRedirects: 0 })
    const html = await response.text()

    expect(response.status()).toBe(404)
    expect(response.headers()['content-security-policy']).toMatch(/'nonce-/)
    // Rendered on the server, not left for JavaScript: lang, a heading and the main landmark.
    expect(html).toContain(`<html lang="${page.lang}"`)
    expect(html).toMatch(/<main id="main"/)
    expect(html).toMatch(new RegExp(`<h1[^>]*>[^<]*${page.title}`))
    expect(html).toMatch(/<meta name="robots" content="noindex/)
    expect(html).toMatch(new RegExp(`<title>${page.title}[^<]*</title>`))
    expect(html.match(/<title>/g)).toHaveLength(1)
  })
}
