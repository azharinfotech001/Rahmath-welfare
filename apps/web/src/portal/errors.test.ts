import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import en from '@rahmath/shared/messages/en.json'
import {
  DATABASE_MESSAGE_KEYS,
  OTP_ERROR_KEYS_FOR_TEST,
  otpErrorKey,
  portalFailure,
} from './errors.ts'

const MIGRATION = readFileSync(
  new URL(
    '../../../../supabase/migrations/20261225120000_membership_workflow.sql',
    import.meta.url,
  ),
  'utf8',
)

describe('portalFailure', () => {
  it('turns a refusal the applicant can fix into a translated message for that field', () => {
    expect(portalFailure({ code: 'P0001', message: 'Applicants must be 18 or older' })).toEqual({
      messageKey: 'validation.membership.adult',
      field: 'dateOfBirth',
    })
  })

  it('turns a form-level refusal into a translated message', () => {
    expect(
      portalFailure({
        code: 'P0001',
        message: 'Upload at least one identity document before you submit',
      }),
    ).toEqual({ messageKey: 'portal.errors.identityRequired' })
  })

  it('says only "not allowed" for a permission error', () => {
    expect(
      portalFailure({ code: '42501', message: 'permission denied for table members' }),
    ).toEqual({
      messageKey: 'portal.errors.forbidden',
    })
  })

  it('never shows a refusal it does not know, or any other database error', () => {
    expect(portalFailure({ code: 'P0001', message: 'Something new' })).toEqual({
      messageKey: 'portal.errors.unexpected',
    })
    expect(portalFailure({ code: '23505', message: 'duplicate key value' })).toEqual({
      messageKey: 'portal.errors.unexpected',
    })
    expect(portalFailure(null)).toEqual({ messageKey: 'portal.errors.unexpected' })
  })

  it('treats one open application per person as "you already have one"', () => {
    expect(
      portalFailure({
        code: '23505',
        message:
          'duplicate key value violates unique constraint "membership_applications_one_open"',
      }),
    ).toEqual({ messageKey: 'portal.errors.applicationExists' })
  })

  it('maps only messages the membership migration really raises', () => {
    for (const message of Object.keys(DATABASE_MESSAGE_KEYS)) {
      expect(MIGRATION, message).toContain(`'${message}'`)
    }
  })
})

describe('otpErrorKey', () => {
  it('says a wrong or expired code is wrong, without saying which', () => {
    expect(otpErrorKey({ code: 'otp_expired', status: 403 })).toBe('portal.errors.codeInvalid')
  })

  it('says codes cannot be sent when the SMS hook has no provider', () => {
    expect(otpErrorKey({ code: 'unknown', status: 503 })).toBe('portal.errors.smsUnavailable')
  })

  it.each(['over_sms_send_rate_limit', 'over_request_rate_limit'])('asks to wait on %s', (code) => {
    expect(otpErrorKey({ code, status: 429 })).toBe('portal.errors.rateLimited')
  })

  it('falls back to "something went wrong"', () => {
    expect(otpErrorKey({ code: 'unexpected_failure', status: 500 })).toBe(
      'portal.errors.unexpected',
    )
    expect(otpErrorKey(null)).toBe('portal.errors.unexpected')
  })
})

describe('message keys', () => {
  const has = (key: string): boolean =>
    typeof key
      .split('.')
      .reduce<unknown>(
        (node, part) =>
          node && typeof node === 'object' ? (node as Record<string, unknown>)[part] : undefined,
        en,
      ) === 'string'

  it('every key the portal hands to the UI exists in the English catalog', () => {
    const keys = [
      ...Object.values(DATABASE_MESSAGE_KEYS).map((failure) => failure.messageKey),
      ...OTP_ERROR_KEYS_FOR_TEST,
    ]
    expect(keys.filter((key) => !has(key))).toEqual([])
  })
})
