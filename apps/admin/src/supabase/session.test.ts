import { NextRequest } from 'next/server'
import { afterEach, describe, expect, test, vi } from 'vitest'
import type { AdminEnvironment } from '../env.ts'

type CookieAdapter = {
  getAll: () => { name: string; value: string }[]
  setAll: (cookies: { name: string; value: string; options: object }[], headers: object) => void
}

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
vi.mock('../log.ts', () => ({ logServerError: log }))

const { readSession } = await import('./session.ts')

const ENVIRONMENT: AdminEnvironment = {
  siteUrl: 'https://admin.example.org',
  isHttps: true,
  supabaseUrl: 'https://project.supabase.co',
  publishableKey: 'sb_publishable_x',
}
const request = () => new NextRequest(new URL('/staff', ENVIRONMENT.siteUrl))
const claimsAt = (aal: unknown) => ({ data: { claims: { aal } }, error: null })

describe('readSession', () => {
  afterEach(() => {
    auth.claims = { data: null, error: null }
    auth.refresh = null
    log.mockClear()
  })

  test.each([
    ['aal2', 'aal2'],
    ['aal1', 'aal1'],
    ['aal3', 'anonymous'],
    [undefined, 'anonymous'],
  ])('a verified token at %s counts as %s', async (aal, level) => {
    auth.claims = claimsAt(aal)
    expect((await readSession(request(), ENVIRONMENT)).level).toBe(level)
  })

  test('no session is anonymous and is not an error', async () => {
    const session = await readSession(request(), ENVIRONMENT)
    expect(session).toEqual({ level: 'anonymous', cookies: [], headers: {} })
    expect(log).not.toHaveBeenCalled()
  })

  test('a token that cannot be verified is anonymous, and the failure is logged', async () => {
    auth.claims = { data: { claims: { aal: 'aal2' } }, error: new Error('bad signature') }
    expect((await readSession(request(), ENVIRONMENT)).level).toBe('anonymous')
    expect(log).toHaveBeenCalledWith('proxy session check', auth.claims.error)
  })

  test('passes refreshed cookies and cache headers on, and onto the request', async () => {
    auth.claims = claimsAt('aal2')
    auth.refresh = (adapter) =>
      adapter.setAll([{ name: 'sb-auth', value: 'fresh', options: { path: '/' } }], {
        'Cache-Control': 'private, no-store',
      })
    const incoming = request()
    incoming.cookies.set('sb-auth', 'stale')
    const session = await readSession(incoming, ENVIRONMENT)
    expect(auth.seen).toEqual([{ name: 'sb-auth', value: 'stale' }])
    expect(session.cookies).toEqual([{ name: 'sb-auth', value: 'fresh', options: { path: '/' } }])
    expect(session.headers).toEqual({ 'Cache-Control': 'private, no-store' })
    expect(incoming.cookies.get('sb-auth')?.value).toBe('fresh')
  })
})
