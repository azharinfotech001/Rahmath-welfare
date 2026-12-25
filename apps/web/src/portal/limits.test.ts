import { createHmac } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const rpc = vi.hoisted(() => vi.fn())
vi.mock('./service.ts', () => ({ createServiceClient: () => ({ rpc }) }))
const log = vi.hoisted(() => vi.fn())
vi.mock('./log.ts', () => ({ logServerError: log }))
const forwarded = vi.hoisted(() => ({ value: null as string | null }))
vi.mock('next/headers', () => ({
  headers: async () =>
    new Headers(forwarded.value === null ? {} : { 'x-forwarded-for': forwarded.value }),
}))

const { allowPortalAction, clientAddress, hashKey, LIMIT_MESSAGE_KEYS } =
  await import('./limits.ts')

const SECRET = 'test-only-secret-of-at-least-thirty-two-chars'
const hmac = (value: string) => createHmac('sha256', SECRET).update(value).digest('hex')

beforeEach(() => {
  rpc.mockReset()
  log.mockReset()
  forwarded.value = '203.0.113.9, 10.0.0.1'
  vi.stubEnv('RATE_LIMIT_SECRET', SECRET)
})
afterEach(() => {
  vi.unstubAllEnvs()
})

describe('hashKey', () => {
  test('gives an HMAC-SHA256 keyed with the server secret, so a number cannot be guessed back', () => {
    expect(hashKey('+919000000004')).toBe(hmac('+919000000004'))
    expect(hashKey('+919000000004')).toMatch(/^[0-9a-f]{64}$/)
  })

  test('refuses to hash without a secret of at least 32 characters', () => {
    vi.stubEnv('RATE_LIMIT_SECRET', '')
    expect(() => hashKey('x')).toThrow(/RATE_LIMIT_SECRET/)
    vi.stubEnv('RATE_LIMIT_SECRET', 'short')
    expect(() => hashKey('x')).toThrow(/RATE_LIMIT_SECRET/)
  })
})

describe('clientAddress', () => {
  test('takes the first address the host forwarded', () => {
    expect(clientAddress('203.0.113.9, 10.0.0.1')).toBe('203.0.113.9')
  })

  test('counts an IPv6 client by its /64 network, which one home or phone usually holds', () => {
    expect(clientAddress('2001:db8:1:2:aaaa:bbbb:cccc:dddd')).toBe('2001:db8:1:2::/64')
    expect(clientAddress('2001:DB8:1:2::7')).toBe('2001:db8:1:2::/64')
    expect(clientAddress('2001:db8::1')).toBe('2001:db8:0:0::/64')
    expect(clientAddress('::1')).toBe('0:0:0:0::/64')
  })

  test('keeps IPv4 addresses whole, including IPv4 written inside IPv6', () => {
    expect(clientAddress('::ffff:203.0.113.9')).toBe('203.0.113.9')
  })

  test('falls back to one shared bucket when no address was forwarded', () => {
    expect(clientAddress(null)).toBe('unknown')
    expect(clientAddress('  ')).toBe('unknown')
  })
})

describe('LIMIT_MESSAGE_KEYS', () => {
  test('tells the member to wait when limited, and that something went wrong otherwise', () => {
    expect(LIMIT_MESSAGE_KEYS).toEqual({
      limited: 'portal.errors.rateLimited',
      unavailable: 'portal.errors.unexpected',
    })
  })
})

describe('allowPortalAction', () => {
  test('asks the database with hashes of the subject and the client address', async () => {
    rpc.mockResolvedValue({ data: true, error: null })

    const outcome = await allowPortalAction('send_code', '+919000000004')

    expect(outcome).toBe('allowed')
    expect(rpc).toHaveBeenCalledWith('allow_portal_action', {
      action: 'send_code',
      subject_key: hmac('+919000000004'),
      client_key: hmac('203.0.113.9'),
    })
  })

  test('reports a refusal as limited', async () => {
    rpc.mockResolvedValue({ data: false, error: null })

    expect(await allowPortalAction('check_code', '+919000000004')).toBe('limited')
    expect(log).not.toHaveBeenCalled()
  })

  test('reports a failed check as unavailable, never as allowed, and logs no personal data', async () => {
    rpc.mockResolvedValue({ data: null, error: { code: 'PGRST', message: 'down' } })

    expect(await allowPortalAction('upload', 'user-id')).toBe('unavailable')
    expect(log).toHaveBeenCalledWith(
      'check portal limit',
      { code: 'PGRST', message: 'down' },
      { action: 'upload' },
    )
  })

  test('stops the step when the secret is missing, without asking the database', async () => {
    vi.stubEnv('RATE_LIMIT_SECRET', '')

    expect(await allowPortalAction('send_code', '+919000000004')).toBe('unavailable')
    expect(rpc).not.toHaveBeenCalled()
    expect(log).toHaveBeenCalledTimes(1)
  })

  test('treats a thrown error the same way', async () => {
    rpc.mockRejectedValue(new Error('network'))

    expect(await allowPortalAction('save', 'user-id')).toBe('unavailable')
    expect(log).toHaveBeenCalledTimes(1)
  })
})
