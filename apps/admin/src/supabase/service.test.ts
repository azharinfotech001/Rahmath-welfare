import { afterEach, describe, expect, test, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const { getServiceRoleKey } = await import('./service.ts')

describe('getServiceRoleKey', () => {
  afterEach(() => vi.unstubAllEnvs())

  test('is read only when asked for, and must be present', () => {
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-key')
    expect(getServiceRoleKey()).toBe('service-key')
    vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', '')
    expect(() => getServiceRoleKey()).toThrow(/SUPABASE_SERVICE_ROLE_KEY/)
  })
})
