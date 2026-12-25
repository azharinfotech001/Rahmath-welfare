import { NextRequest } from 'next/server'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { RequestSession } from './supabase/session.ts'

const session = vi.hoisted(() => ({
  current: { level: 'anonymous', cookies: [], headers: {} } as RequestSession,
}))
vi.mock('./supabase/session.ts', () => ({ readSession: async () => session.current }))

const { config, proxy } = await import('./proxy.ts')

const SITE = 'https://admin.example.org'
const get = (path: string) => proxy(new NextRequest(new URL(path, SITE)))
const nonceOf = (policy: string | null) => /'nonce-([^']+)'/.exec(policy ?? '')?.[1]

describe('proxy', () => {
  beforeEach(() => {
    vi.stubEnv('ADMIN_SITE_URL', SITE)
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co')
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_x')
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    session.current = { level: 'anonymous', cookies: [], headers: {} }
  })

  test('sends someone who is signed out to sign in, keeping where they were going', async () => {
    const response = await get('/staff')
    expect(response.status).toBe(303)
    expect(response.headers.get('location')).toBe(`${SITE}/sign-in?next=%2Fstaff`)
  })

  test('sends a password-only session to the authenticator step', async () => {
    session.current = { level: 'aal1', cookies: [], headers: {} }
    const response = await get('/')
    expect(response.headers.get('location')).toBe(`${SITE}/mfa`)
  })

  test('lets an aal2 session through with a nonce CSP, also forwarded to Next.js', async () => {
    session.current = { level: 'aal2', cookies: [], headers: {} }
    const response = await get('/staff')
    const policy = response.headers.get('content-security-policy')
    expect(response.status).toBe(200)
    expect(policy).toMatch(/script-src 'self' 'nonce-[A-Za-z0-9+/=]+' 'strict-dynamic'/)
    expect(policy).toContain("connect-src 'self'")
    expect(policy).toContain('upgrade-insecure-requests')
    expect(response.headers.get('x-middleware-request-content-security-policy')).toBe(policy)
  })

  test('leaves a member document to its own stricter policy, still behind the session check', async () => {
    session.current = { level: 'aal2', cookies: [], headers: {} }
    const response = await get('/documents/0b7c6a64-3c1f-4d47-9a43-1f5b2d1e9c10')
    expect(response.status).toBe(200)
    expect(response.headers.get('content-security-policy')).toBeNull()
    expect(response.headers.get('x-middleware-request-content-security-policy')).toBeNull()

    session.current = { level: 'aal1', cookies: [], headers: {} }
    const refused = await get('/documents/0b7c6a64-3c1f-4d47-9a43-1f5b2d1e9c10')
    expect(refused.status).toBe(303)
  })

  test('uses a fresh nonce for every request', async () => {
    const first = nonceOf((await get('/sign-in')).headers.get('content-security-policy'))
    const second = nonceOf((await get('/sign-in')).headers.get('content-security-policy'))
    expect(first).toBeTruthy()
    expect(first).not.toBe(second)
  })

  test('returns refreshed session cookies and cache headers, on redirects too', async () => {
    session.current = {
      level: 'aal1',
      cookies: [{ name: 'sb-auth', value: 'fresh', options: { httpOnly: true, path: '/' } }],
      headers: { 'Cache-Control': 'private, no-cache, no-store' },
    }
    const response = await get('/staff')
    expect(response.status).toBe(303)
    expect(response.cookies.get('sb-auth')?.value).toBe('fresh')
    expect(response.headers.get('cache-control')).toBe('private, no-cache, no-store')
  })

  test('does not upgrade requests on a plain-http local site', async () => {
    vi.stubEnv('ADMIN_SITE_URL', 'http://localhost:3001')
    const response = await get('/sign-in')
    expect(response.headers.get('content-security-policy')).not.toContain(
      'upgrade-insecure-requests',
    )
  })

  test('runs on pages but not on Next.js assets', () => {
    const matcher = new RegExp(`^${config.matcher[0]}$`)
    expect(matcher.test('/staff')).toBe(true)
    expect(matcher.test('/_next/static/chunk.js')).toBe(false)
    expect(matcher.test('/robots.txt')).toBe(false)
  })
})
