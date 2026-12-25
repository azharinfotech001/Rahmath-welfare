import { afterEach, describe, expect, test, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('react', () => ({ cache: <T>(fn: T) => fn }))
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`)
  },
}))
const log = vi.hoisted(() => vi.fn())
vi.mock('../log.ts', () => ({ logServerError: log }))

type Result = { data: unknown; error: unknown }
const db = vi.hoisted(() => ({
  claims: { data: null, error: null } as Result,
  profile: { data: null, error: null } as Result,
  roles: { data: [], error: null } as Result,
}))

function query(result: () => Result) {
  const chain = {
    select: () => chain,
    eq: () => chain,
    is: () => Promise.resolve(result()),
    maybeSingle: () => Promise.resolve(result()),
  }
  return chain
}
vi.mock('../supabase/server.ts', () => ({
  createClient: async () => ({
    auth: { getClaims: async () => db.claims },
    from: (table: string) => query(() => (table === 'staff_profiles' ? db.profile : db.roles)),
  }),
}))

const { requireAal2 } = await import('./staff.ts')

const USER = '3f0f8f6e-2b1c-4d2e-9a1b-7c6d5e4f3a2b'
const at = (aal: string) => ({ data: { claims: { aal, sub: USER } }, error: null })
const profile = (isActive: boolean) => ({
  data: { full_name: 'DEMO Staff', designation: null, is_active: isActive },
  error: null,
})

describe('requireAal2', () => {
  afterEach(() => {
    db.claims = { data: null, error: null }
    db.profile = { data: null, error: null }
    db.roles = { data: [], error: null }
    log.mockClear()
  })

  test('sends someone without a session to sign in, without logging', async () => {
    await expect(requireAal2()).rejects.toThrow('redirect:/sign-in')
    expect(log).not.toHaveBeenCalled()
  })

  test('sends someone whose token cannot be verified to sign in, and logs it', async () => {
    db.claims = { data: at('aal2').data, error: new Error('bad signature') }
    await expect(requireAal2()).rejects.toThrow('redirect:/sign-in')
    expect(log).toHaveBeenCalledWith('staff session check', db.claims.error)
  })

  test('sends a password-only session to the authenticator step', async () => {
    db.claims = at('aal1')
    await expect(requireAal2()).rejects.toThrow('redirect:/mfa')
  })

  test('an account without a staff profile has no staff context', async () => {
    db.claims = at('aal2')
    expect((await requireAal2()).staff).toBeNull()
  })

  test('active staff get their roles, in the fixed role order', async () => {
    db.claims = at('aal2')
    db.profile = profile(true)
    db.roles = { data: [{ role: 'auditor' }, { role: 'super_admin' }], error: null }
    expect((await requireAal2()).staff).toEqual({
      userId: USER,
      fullName: 'DEMO Staff',
      designation: null,
      isActive: true,
      roles: ['super_admin', 'auditor'],
    })
  })

  test('inactive staff hold no roles, as in the database', async () => {
    db.claims = at('aal2')
    db.profile = profile(false)
    db.roles = { data: [{ role: 'super_admin' }], error: null }
    expect((await requireAal2()).staff?.roles).toEqual([])
  })

  test('a failed read is an error, never an empty role list', async () => {
    db.claims = at('aal2')
    db.profile = profile(true)
    db.roles = { data: null, error: new Error('timeout') }
    await expect(requireAal2()).rejects.toThrow('Could not load the signed-in staff profile')
  })
})
