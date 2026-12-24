import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { config, proxy } from './proxy.ts'

const SITE = 'https://example.org'
const nonceOf = (policy: string | null) => /'nonce-([^']+)'/.exec(policy ?? '')?.[1]
const get = (path: string, headers: Record<string, string> = {}) =>
  proxy(new NextRequest(new URL(path, SITE), { headers }))

describe('proxy', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', SITE)
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test('sends a nonce-based CSP with a known page, and forwards the same policy to Next.js', () => {
    const response = get('/ur/about')
    const policy = response.headers.get('content-security-policy')

    expect(response.status).toBe(200)
    expect(policy).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/)
    expect(response.headers.get('x-middleware-request-content-security-policy')).toBe(policy)
  })

  test('upgrades insecure requests when the site is served over https', () => {
    expect(get('/en').headers.get('content-security-policy')).toContain('upgrade-insecure-requests')
  })

  test('does not upgrade requests on a plain-http development site', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'http://localhost:3000')
    expect(get('/en').headers.get('content-security-policy')).not.toContain(
      'upgrade-insecure-requests',
    )
  })

  test('uses a fresh nonce for every request', () => {
    const first = nonceOf(get('/en').headers.get('content-security-policy'))
    const second = nonceOf(get('/en').headers.get('content-security-policy'))
    expect(first).toBeTruthy()
    expect(first).not.toBe(second)
  })

  test('replaces a CSP header sent by the client', () => {
    const response = get('/en', { 'content-security-policy': "script-src 'nonce-ATTACKER'" })
    expect(response.headers.get('x-middleware-request-content-security-policy')).not.toContain(
      'ATTACKER',
    )
  })

  test('redirects a path without a language to the English page, with the CSP', () => {
    const response = get('/about')
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe(`${SITE}/en/about`)
    expect(response.headers.get('content-security-policy')).toContain("'nonce-")
  })

  test.each(['/en/nope', '/ur/about/more', '/te/x.y'])(
    'answers %s with a rendered 404 page that keeps the CSP',
    (path) => {
      const response = get(path)
      const policy = response.headers.get('content-security-policy')
      expect(response.status).toBe(404)
      expect(response.headers.get('x-middleware-rewrite')).toBe(`${SITE}${path}`)
      expect(policy).toContain("'nonce-")
      expect(response.headers.get('x-middleware-request-content-security-policy')).toBe(policy)
    },
  )
})

describe('proxy matcher', () => {
  const [pattern] = config.matcher
  const matches = (path: string) => new RegExp(`^${pattern}$`).test(path)

  test.each(['/', '/en', '/ur/about', '/en/x.y', '/foo.txt'])('runs for %s', (path) => {
    expect(matches(path)).toBe(true)
  })

  test.each([
    '/_next/static/chunks/a.js',
    '/_next/image',
    '/favicon.ico',
    '/robots.txt',
    '/sitemap.xml',
    '/opengraph-image',
    '/opengraph-image-1a2b3c',
    '/icon.svg',
  ])('skips %s', (path) => {
    expect(matches(path)).toBe(false)
  })
})
