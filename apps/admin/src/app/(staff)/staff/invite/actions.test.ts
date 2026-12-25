import { afterEach, describe, expect, test, vi } from 'vitest'
import { IDLE } from '../../../../forms/state.ts'

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
const log = vi.hoisted(() => vi.fn())
vi.mock('../../../../log.ts', async (original) => ({
  ...(await original<object>()),
  logServerError: log,
}))

const NEW_USER = '2eaf4cd1-b228-4272-aefe-7eaae99307ba'
const state = vi.hoisted(() => ({
  staff: null as null | { isActive: boolean; roles: string[] },
  invitation: { ok: true, userId: '' } as Record<string, unknown>,
  profileError: null as unknown,
  serviceClients: 0,
}))
vi.mock('../../../../auth/staff.ts', async (original) => ({
  ...(await original<object>()),
  requireAal2: async () => ({
    staff: state.staff,
    supabase: { rpc: async () => ({ error: state.profileError }) },
  }),
}))
vi.mock('../../../../supabase/service.ts', () => ({
  createServiceClient: () => {
    state.serviceClients += 1
    return { auth: { admin: {} } }
  },
}))
vi.mock('../../../../staff/invitation.ts', () => ({
  sendStaffInvitation: async () => state.invitation,
}))

const { inviteStaff } = await import('./actions.ts')

const submit = (fields: Record<string, string>) => {
  const data = new FormData()
  for (const [name, value] of Object.entries(fields)) {
    data.set(name, value)
  }
  return inviteStaff(IDLE, data)
}
const VALID = { email: 'new.staff@example.com', fullName: 'Ayesha Begum', designation: '' }
const superAdmin = { isActive: true, roles: ['super_admin'] }

describe('inviteStaff', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    state.staff = null
    state.invitation = { ok: true, userId: NEW_USER }
    state.profileError = null
    state.serviceClients = 0
    log.mockClear()
  })

  test.each([
    ['no staff profile', null],
    ['an active auditor', { isActive: true, roles: ['auditor'] }],
    ['an inactive super admin', { isActive: false, roles: ['super_admin'] }],
  ])('refuses %s before the service-role client exists', async (_who, staff) => {
    state.staff = staff
    expect(await submit(VALID)).toEqual({
      status: 'error',
      messageKey: 'admin.invite.forbidden',
    })
    expect(state.serviceClients).toBe(0)
  })

  test('checks the input before inviting anyone', async () => {
    state.staff = superAdmin
    const result = await submit({ ...VALID, email: 'not-an-email' })
    expect(result.fieldErrors?.email).toBeDefined()
    expect(state.serviceClients).toBe(0)
  })

  test('says so when the email address already has an account', async () => {
    vi.stubEnv('ADMIN_SITE_URL', 'https://admin.example.org')
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co')
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_x')
    state.staff = superAdmin
    state.invitation = {
      ok: false,
      stage: 'create',
      error: Object.assign(new Error('exists'), { code: 'email_exists' }),
    }
    expect(await submit(VALID)).toEqual({
      status: 'error',
      messageKey: 'admin.errors.emailExists',
    })
  })

  test('logs when the account made for a failed invitation could not be removed', async () => {
    vi.stubEnv('ADMIN_SITE_URL', 'https://admin.example.org')
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co')
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_x')
    state.staff = superAdmin
    const error = Object.assign(new Error('smtp'), { code: 'unexpected_failure' })
    state.invitation = { ok: false, stage: 'invite', error, rolledBack: false }
    expect((await submit(VALID)).status).toBe('error')
    expect(log).toHaveBeenCalledWith('remove account after failed invitation', error)
  })

  test('reports a half-finished invitation with the new account id in the log', async () => {
    vi.stubEnv('ADMIN_SITE_URL', 'https://admin.example.org')
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co')
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_x')
    state.staff = superAdmin
    state.profileError = { code: '42501', message: 'not allowed' }
    expect((await submit(VALID)).messageKey).toBe('admin.invite.profileFailed')
    expect(log).toHaveBeenCalledWith(
      `create staff profile after invitation (user ${NEW_USER})`,
      state.profileError,
    )
  })

  test('confirms the invitation by email address', async () => {
    vi.stubEnv('ADMIN_SITE_URL', 'https://admin.example.org')
    vi.stubEnv('SUPABASE_URL', 'https://project.supabase.co')
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_x')
    state.staff = superAdmin
    expect(await submit(VALID)).toEqual({
      status: 'success',
      messageKey: 'admin.invite.sent',
      messageValues: { email: 'new.staff@example.com' },
    })
  })
})
