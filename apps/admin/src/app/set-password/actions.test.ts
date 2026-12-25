import { afterEach, describe, expect, test, vi } from 'vitest'
import { IDLE } from '../../forms/state.ts'

vi.mock('server-only', () => ({}))
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`)
  },
}))
const state = vi.hoisted(() => ({
  assurance: { ok: true, levels: { currentLevel: 'aal1', nextLevel: 'aal1' } } as Record<
    string,
    unknown
  >,
  updateError: null as unknown,
  updates: 0,
}))
vi.mock('../../supabase/server.ts', () => ({
  createClient: async () => ({
    auth: {
      updateUser: async () => {
        state.updates += 1
        return { error: state.updateError }
      },
    },
  }),
}))
vi.mock('../../auth/assurance.ts', () => ({
  verifiedAssuranceLevels: async () => state.assurance,
}))
const log = vi.hoisted(() => vi.fn())
vi.mock('../../log.ts', async (original) => ({
  ...(await original<object>()),
  logServerError: log,
}))

const { setPassword } = await import('./actions.ts')

const PASSWORD = 'A-long-enough-pass2026'
const submit = (password = PASSWORD, confirmation = password) => {
  const data = new FormData()
  data.set('password', password)
  data.set('confirmation', confirmation)
  return setPassword(IDLE, data)
}

describe('setPassword', () => {
  afterEach(() => {
    state.assurance = { ok: true, levels: { currentLevel: 'aal1', nextLevel: 'aal1' } }
    state.updateError = null
    state.updates = 0
    log.mockClear()
  })

  test('checks the input first', async () => {
    const result = await submit(PASSWORD, 'something else')
    expect(result.status).toBe('error')
    expect(state.updates).toBe(0)
  })

  // A stolen password-only session must not be able to replace the password of an account that
  // has an authenticator.
  test('sends a session that has not used the authenticator to that step, changing nothing', async () => {
    state.assurance = { ok: true, levels: { currentLevel: 'aal1', nextLevel: 'aal2' } }
    await expect(submit()).rejects.toThrow('redirect:/mfa?next=%2Fset-password')
    expect(state.updates).toBe(0)
  })

  test('refuses when the session cannot be verified, changing nothing', async () => {
    state.assurance = { ok: false, error: new Error('auth down') }
    expect(await submit()).toEqual({ status: 'error', messageKey: 'admin.errors.unexpected' })
    expect(state.updates).toBe(0)
    expect(log).toHaveBeenCalled()
  })

  test('shows why the auth server refused the new password', async () => {
    state.updateError = Object.assign(new Error('same'), { code: 'same_password' })
    expect(await submit()).toEqual({ status: 'error', messageKey: 'admin.errors.samePassword' })
  })

  test('saves the password, then continues to the authenticator page', async () => {
    await expect(submit()).rejects.toThrow('redirect:/mfa')
    expect(state.updates).toBe(1)
  })
})
