import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const session = vi.hoisted(() => ({
  current: { isSignedIn: false, cookies: [], headers: {} } as {
    isSignedIn: boolean
    cookies: { name: string; value: string; options: Record<string, unknown> }[]
    headers: Record<string, string>
  },
  calls: 0,
}))
vi.mock('./portal/session.ts', () => ({
  readSession: async () => {
    session.calls += 1
    return session.current
  },
}))

const { config, proxy } = await import('./proxy.ts')

const SITE = 'https://example.org'
const nonceOf = (policy: string | null) => /'nonce-([^']+)'/.exec(policy ?? '')?.[1]
const get = (path: string, headers: Record<string, string> = {}) =>
  proxy(new NextRequest(new URL(path, SITE), { headers }))

describe('proxy', async () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', SITE)
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test('sends a nonce-based CSP with a known page, and forwards the same policy to Next.js', async () => {
    const response = await get('/ur/about')
    const policy = response.headers.get('content-security-policy')

    expect(response.status).toBe(200)
    expect(policy).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/)
    expect(response.headers.get('x-middleware-request-content-security-policy')).toBe(policy)
  })

  test('upgrades insecure requests when the site is served over https', async () => {
    expect((await get('/en')).headers.get('content-security-policy')).toContain(
      'upgrade-insecure-requests',
    )
  })

  test('does not upgrade requests on a plain-http development site', async () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'http://localhost:3000')
    expect((await get('/en')).headers.get('content-security-policy')).not.toContain(
      'upgrade-insecure-requests',
    )
  })

  test('uses a fresh nonce for every request', async () => {
    const first = nonceOf((await get('/en')).headers.get('content-security-policy'))
    const second = nonceOf((await get('/en')).headers.get('content-security-policy'))
    expect(first).toBeTruthy()
    expect(first).not.toBe(second)
  })

  test('replaces a CSP header sent by the client', async () => {
    const response = await get('/en', { 'content-security-policy': "script-src 'nonce-ATTACKER'" })
    expect(response.headers.get('x-middleware-request-content-security-policy')).not.toContain(
      'ATTACKER',
    )
  })

  test('redirects a path without a language to the English page, with the CSP', async () => {
    const response = await get('/about')
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe(`${SITE}/en/about`)
    expect(response.headers.get('content-security-policy')).toContain("'nonce-")
  })

  test.each(['/en/nope', '/ur/about/more', '/te/x.y'])(
    'answers %s with a rendered 404 page that keeps the CSP',
    async (path) => {
      const response = await get(path)
      const policy = response.headers.get('content-security-policy')
      expect(response.status).toBe(404)
      expect(response.headers.get('x-middleware-rewrite')).toBe(`${SITE}${path}`)
      expect(policy).toContain("'nonce-")
      expect(response.headers.get('x-middleware-request-content-security-policy')).toBe(policy)
    },
  )
})

describe('proxy and the member portal', () => {
  const TOKEN = '0123456789abcdef0123456789abcdef'
  const enable = () => {
    vi.stubEnv('MEMBER_PORTAL_ENABLED', 'true')
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co')
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_x')
  }
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', SITE)
    vi.stubEnv('MEMBER_PORTAL_ENABLED', '')
    session.current = { isSignedIn: false, cookies: [], headers: {} }
    session.calls = 0
  })
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test.each(['/en/portal', '/ur/portal/card', `/te/verify/${TOKEN}`])(
    'answers %s with a 404 while the portal is off, without reading a session',
    async (path) => {
      expect((await get(path)).status).toBe(404)
      expect(session.calls).toBe(0)
    },
  )

  test('sends a signed-out visitor to the login page in their language, with refreshed cookies', async () => {
    enable()
    session.current = {
      isSignedIn: false,
      cookies: [{ name: 'sb-auth', value: '', options: { maxAge: 0 } }],
      headers: { 'cache-control': 'private, no-store' },
    }
    const response = await get('/ur/portal/documents')
    expect(response.status).toBe(307)
    expect(response.headers.get('location')).toBe(`${SITE}/ur/login`)
    expect(response.headers.get('set-cookie')).toContain('sb-auth=')
  })

  test('lets a signed-in member through, privately and never cached or indexed', async () => {
    enable()
    session.current = { isSignedIn: true, cookies: [], headers: {} }
    const response = await get('/en/portal/application')
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
    expect(response.headers.get('content-security-policy')).toContain("'nonce-")
  })

  test('leaves the card image its own stricter policy', async () => {
    enable()
    session.current = { isSignedIn: true, cookies: [], headers: {} }
    const response = await get('/en/portal/card/image')
    expect(response.status).toBe(200)
    expect(response.headers.get('content-security-policy')).toBeNull()
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  test('answers a signed-out request for the card image with 401, not the login page', async () => {
    enable()
    const response = await get('/te/portal/card/image')
    expect(response.status).toBe(401)
    expect(response.headers.get('location')).toBeNull()
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })

  test('lets a signed-out form submission reach its action, which sends the member to log in', async () => {
    enable()
    const response = await proxy(
      new NextRequest(new URL('/en/portal/documents', SITE), {
        method: 'POST',
        headers: { 'next-action': 'abc123' },
      }),
    )
    expect(response.status).toBe(200)
    expect(response.headers.get('location')).toBeNull()
  })

  test('refreshes the session on the login page but never redirects from it', async () => {
    enable()
    const response = await get('/te/login')
    expect(response.status).toBe(200)
    expect(session.calls).toBe(1)
  })

  test('serves the card check without a session, privately', async () => {
    enable()
    const response = await get(`/en/verify/${TOKEN}`)
    expect(response.status).toBe(200)
    expect(session.calls).toBe(0)
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
  })

  test.each(['/en/portal/nope', '/en/verify/not-a-token'])(
    'still answers %s with a 404',
    async (path) => {
      enable()
      session.current = { isSignedIn: true, cookies: [], headers: {} }
      expect((await get(path)).status).toBe(404)
    },
  )

  test('leaves public pages alone when the portal is on', async () => {
    enable()
    const response = await get('/en/about')
    expect(response.status).toBe(200)
    expect(session.calls).toBe(0)
    expect(response.headers.get('x-robots-tag')).toBeNull()
  })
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
