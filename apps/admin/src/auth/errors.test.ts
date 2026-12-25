import { describe, expect, test } from 'vitest'
import { authErrorKey, classifyDatabaseError } from './errors.ts'

describe('classifyDatabaseError', () => {
  test('a permission error says only that it is not allowed', () => {
    expect(classifyDatabaseError({ code: '42501', message: 'Only a super admin ...' })).toEqual({
      kind: 'forbidden',
    })
  })

  test('a business rule refusal carries the database explanation', () => {
    expect(
      classifyDatabaseError({ code: 'P0001', message: 'A different super admin must approve' }),
    ).toEqual({ kind: 'refused', detail: 'A different super admin must approve' })
  })

  test.each([
    { code: '23505', message: 'duplicate key value violates unique constraint "x"' },
    { code: 'P0001', message: '' },
    { code: 'P0001' },
    { message: 'fetch failed' },
    null,
    undefined,
  ])('anything else is unexpected and leaks nothing: %j', (error) => {
    expect(classifyDatabaseError(error)).toEqual({ kind: 'unexpected' })
  })

  test('a very long refusal is cut short', () => {
    const result = classifyDatabaseError({ code: 'P0001', message: 'x'.repeat(1000) })
    expect(result.kind === 'refused' && result.detail.length).toBe(300)
  })
})

describe('authErrorKey', () => {
  test.each([
    ['invalid_credentials', 'admin.errors.invalidCredentials'],
    // Says nothing about whether the account exists.
    ['email_not_confirmed', 'admin.errors.invalidCredentials'],
    ['mfa_verification_failed', 'admin.errors.invalidCode'],
    ['mfa_challenge_expired', 'admin.errors.invalidCode'],
    ['over_request_rate_limit', 'admin.errors.rateLimited'],
    ['over_email_send_rate_limit', 'admin.errors.rateLimited'],
    ['email_exists', 'admin.errors.emailExists'],
    ['user_already_exists', 'admin.errors.emailExists'],
    ['weak_password', 'validation.staff.passwordWeak'],
    ['same_password', 'admin.errors.samePassword'],
    ['otp_expired', 'admin.errors.linkExpired'],
    ['something_new', 'admin.errors.unexpected'],
  ])('%s', (code, key) => {
    expect(authErrorKey({ code })).toBe(key)
  })

  test('an error without a code is unexpected', () => {
    expect(authErrorKey({})).toBe('admin.errors.unexpected')
    expect(authErrorKey(null)).toBe('admin.errors.unexpected')
  })
})
