import { NextRequest } from 'next/server'
import { afterEach, describe, expect, test, vi } from 'vitest'
import type { EnabledPortal } from './supabase.ts'

type CookieAdapter = {
  getAll: () => { name: string; value: string }[]
  setAll: (cookies: { name: string; value: string; options: object }[], headers: object) => void
}

vi.mock('server-only', () => ({}))
const auth = vi.hoisted(() => ({
  claims: { data: null, error: null } as { data: unknown; error: unknown },
  refresh: null as null | ((adapter: CookieAdapter) => void),
  seen: [] as { name: string; value: string }[],
}))
vi.mock('@supabase/ssr', () => ({
  createServerClient: (_url: string, _key: string, options: { cookies: CookieAdapter }) => ({
    auth: {
      getClaims: async () => {
        auth.seen = options.cookies.getAll()
        auth.refresh?.(options.cookies)
        return auth.claims
      },
    },
  }),
}))
const log = vi.hoisted(() => vi.fn())
vi.mock('./log.ts', () => ({ logServerError: log }))

const { readSession } = await import('./session.ts')

const PORTAL: EnabledPortal = {
  enabled: true,
  siteUrl: 'https://example.org',
  supabaseUrl: 'https://project.supabase.co',
  publishableKey: 'sb_publishable_x',
  isHttps: true,
}
const request = () => new NextRequest(new URL('/en/portal', PORTAL.siteUrl))

describe('readSession', () => {
  afterEach(() => {
    auth.claims = { data: null, error: null }
    auth.refresh = null
    log.mockClear()
  })

  test('a verified token with a subject is signed in', async () => {
    auth.claims = { data: { claims: { sub: 'user-1' } }, error: null }
    expect((await readSession(request(), PORTAL)).isSignedIn).toBe(true)
  })

  test("reads the session from the request's cookies", async () => {
    const incoming = new NextRequest(new URL('/en/portal', PORTAL.siteUrl), {
      headers: { cookie: 'sb-auth=old' },
    })
    await readSession(incoming, PORTAL)
    expect(auth.seen).toEqual([{ name: 'sb-auth', value: 'old' }])
  })

  test('no session is signed out and is not an error', async () => {
    expect(await readSession(request(), PORTAL)).toEqual({
      isSignedIn: false,
      cookies: [],
      headers: {},
    })
    expect(log).not.toHaveBeenCalled()
  })

  test('a token that cannot be verified is signed out, and the failure is logged', async () => {
    auth.claims = { data: { claims: { sub: 'user-1' } }, error: new Error('bad signature') }
    expect((await readSession(request(), PORTAL)).isSignedIn).toBe(false)
    expect(log).toHaveBeenCalledWith('proxy session check', auth.claims.error)
  })

  test('passes refreshed cookies and cache headers on, and onto the request', async () => {
    const incoming = request()
    auth.claims = { data: { claims: { sub: 'user-1' } }, error: null }
    auth.refresh = (adapter) =>
      adapter.setAll([{ name: 'sb-auth', value: 'new', options: { httpOnly: true } }], {
        'cache-control': 'private, no-store',
      })
    const session = await readSession(incoming, PORTAL)
    expect(session.cookies).toEqual([
      { name: 'sb-auth', value: 'new', options: { httpOnly: true } },
    ])
    expect(session.headers).toEqual({ 'cache-control': 'private, no-store' })
    expect(incoming.cookies.get('sb-auth')?.value).toBe('new')
  })
})
