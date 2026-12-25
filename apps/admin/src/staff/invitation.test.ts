import { describe, expect, it, vi } from 'vitest'
import { sendStaffInvitation, type InvitationAdmin } from './invitation.ts'

const EMAIL = 'new.staff@example.com'
const REDIRECT = 'https://admin.example.org/auth/confirm'
const NEW_ID = '2eaf4cd1-b228-4272-aefe-7eaae99307ba'
const authError = (code: string) => Object.assign(new Error(code), { code, status: 422 })

function admin(overrides: Partial<Record<keyof InvitationAdmin, unknown>> = {}): InvitationAdmin {
  return {
    createUser: vi.fn(async () => ({ data: { user: { id: NEW_ID } }, error: null })),
    inviteUserByEmail: vi.fn(async () => ({ data: { user: { id: NEW_ID } }, error: null })),
    deleteUser: vi.fn(async () => ({ data: { user: null }, error: null })),
    ...overrides,
  } as InvitationAdmin
}

describe('sendStaffInvitation', () => {
  it('creates the account, then invites that same account', async () => {
    const calls = admin()
    const result = await sendStaffInvitation(calls, EMAIL, REDIRECT)
    expect(result).toEqual({ ok: true, userId: NEW_ID })
    expect(calls.createUser).toHaveBeenCalledWith({ email: EMAIL, email_confirm: false })
    expect(calls.inviteUserByEmail).toHaveBeenCalledWith(EMAIL, { redirectTo: REDIRECT })
    expect(calls.deleteUser).not.toHaveBeenCalled()
  })

  // Someone who signed up with a future staff member's email would otherwise keep their password
  // on the invited account (verified against the local auth server).
  it('refuses an email that already has an account, without sending anything', async () => {
    const calls = admin({
      createUser: vi.fn(async () => ({ data: { user: null }, error: authError('email_exists') })),
    })
    const result = await sendStaffInvitation(calls, EMAIL, REDIRECT)
    expect(result).toMatchObject({ ok: false, stage: 'create' })
    expect(calls.inviteUserByEmail).not.toHaveBeenCalled()
  })

  it('fails closed when no account comes back and no error is given', async () => {
    const calls = admin({ createUser: vi.fn(async () => ({ data: { user: null }, error: null })) })
    const result = await sendStaffInvitation(calls, EMAIL, REDIRECT)
    expect(result).toMatchObject({ ok: false, stage: 'create' })
    expect(calls.inviteUserByEmail).not.toHaveBeenCalled()
  })

  it('removes the new account when the invitation cannot be sent', async () => {
    const calls = admin({
      inviteUserByEmail: vi.fn(async () => ({ data: { user: null }, error: authError('smtp') })),
    })
    const result = await sendStaffInvitation(calls, EMAIL, REDIRECT)
    expect(result).toMatchObject({ ok: false, stage: 'invite', rolledBack: true })
    expect(calls.deleteUser).toHaveBeenCalledWith(NEW_ID)
  })

  it('says so when the new account could not be removed either', async () => {
    const calls = admin({
      inviteUserByEmail: vi.fn(async () => ({ data: { user: null }, error: authError('smtp') })),
      deleteUser: vi.fn(async () => ({ data: { user: null }, error: authError('down') })),
    })
    const result = await sendStaffInvitation(calls, EMAIL, REDIRECT)
    expect(result).toMatchObject({ ok: false, stage: 'invite', rolledBack: false })
  })

  it('refuses when the invitation went to a different account', async () => {
    const calls = admin({
      inviteUserByEmail: vi.fn(async () => ({
        data: { user: { id: 'someone-else' } },
        error: null,
      })),
    })
    const result = await sendStaffInvitation(calls, EMAIL, REDIRECT)
    expect(result).toMatchObject({ ok: false, stage: 'invite' })
  })
})
