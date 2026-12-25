import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  CONSENT_NOTICE_VERSION,
  MEMBERSHIP_MESSAGE_KEYS,
  TELANGANA_DISTRICTS,
  applicationDecisionSchema,
  applicationDetailsSchema,
  applicationIdSchema,
  documentReviewSchema,
  isAdultOn,
  memberOtpSchema,
  memberStatusSchema,
  membershipReasonSchema,
} from './membership.ts'

const MIGRATION = readFileSync(
  new URL(
    '../../../../supabase/migrations/20261225120000_membership_workflow.sql',
    import.meta.url,
  ),
  'utf8',
)

const valid = {
  fullName: '  Ayesha   Begum ',
  dateOfBirth: '1990-04-01',
  addressLine: 'H.No 1-2-3, Mukarampura',
  district: 'Karimnagar',
  pinCode: '505001',
  occupation: 'Tailor',
  email: '',
}
const today = '2026-12-25'

function firstError(input: Record<string, unknown>): string | undefined {
  const result = applicationDetailsSchema(today).safeParse(input)
  return result.success ? undefined : result.error.issues[0]?.message
}

describe('the district list and consent version match the database', () => {
  it('lists the same 33 districts as private.telangana_districts()', () => {
    const sqlArray = /telangana_districts\(\)[\s\S]*?array\[([\s\S]*?)\]/.exec(MIGRATION)?.[1] ?? ''
    const sqlDistricts = [...sqlArray.matchAll(/'([^']+)'/g)].map((match) => match[1])
    expect(sqlDistricts).toEqual([...TELANGANA_DISTRICTS])
    expect(TELANGANA_DISTRICTS).toHaveLength(33)
  })

  it('uses the version private.current_consent_version() accepts', () => {
    expect(MIGRATION).toContain(`select '${CONSENT_NOTICE_VERSION}'`)
  })
})

describe('applicationDetailsSchema', () => {
  it('accepts a complete application and tidies it', () => {
    expect(applicationDetailsSchema(today).parse(valid)).toEqual({
      fullName: 'Ayesha Begum',
      dateOfBirth: '1990-04-01',
      addressLine: 'H.No 1-2-3, Mukarampura',
      district: 'Karimnagar',
      pinCode: '505001',
      occupation: 'Tailor',
      email: null,
    })
  })

  it('reads PIN codes typed with spaces or Urdu-keyboard digits', () => {
    expect(applicationDetailsSchema(today).parse({ ...valid, pinCode: '۵۰۵ ۰۰۱' }).pinCode).toBe(
      '505001',
    )
  })

  it('keeps a given email in lower case', () => {
    expect(
      applicationDetailsSchema(today).parse({ ...valid, email: ' A@Example.COM ' }).email,
    ).toBe('a@example.com')
  })

  it.each([
    ['fullName', 'A', MEMBERSHIP_MESSAGE_KEYS.fullName],
    ['fullName', 'x'.repeat(121), MEMBERSHIP_MESSAGE_KEYS.fullName],
    ['dateOfBirth', '', MEMBERSHIP_MESSAGE_KEYS.dateOfBirth],
    ['dateOfBirth', '1990-02-30', MEMBERSHIP_MESSAGE_KEYS.dateOfBirth],
    ['dateOfBirth', '1899-12-31', MEMBERSHIP_MESSAGE_KEYS.dateOfBirth],
    ['dateOfBirth', '2008-12-26', MEMBERSHIP_MESSAGE_KEYS.adult],
    ['addressLine', 'abc', MEMBERSHIP_MESSAGE_KEYS.addressLine],
    ['district', 'Guntur', MEMBERSHIP_MESSAGE_KEYS.district],
    ['pinCode', '110001', MEMBERSHIP_MESSAGE_KEYS.pinCode],
    ['pinCode', '50500', MEMBERSHIP_MESSAGE_KEYS.pinCode],
    ['occupation', '', MEMBERSHIP_MESSAGE_KEYS.occupation],
    ['email', 'not-an-email', MEMBERSHIP_MESSAGE_KEYS.email],
  ])('refuses %s %j', (field, value, key) => {
    expect(firstError({ ...valid, [field]: value })).toBe(key)
  })

  it('refuses missing fields with their own message', () => {
    expect(firstError({ ...valid, district: undefined })).toBe(MEMBERSHIP_MESSAGE_KEYS.district)
  })
})

describe('isAdultOn', () => {
  it('counts the 18th birthday itself as adult', () => {
    expect(isAdultOn('2008-12-25', '2026-12-25')).toBe(true)
    expect(isAdultOn('2008-12-26', '2026-12-25')).toBe(false)
  })

  it('treats a 29 February birthday like the database does', () => {
    // Postgres: date '2026-02-28' - interval '18 years' = 2008-02-28.
    expect(isAdultOn('2008-02-28', '2026-02-28')).toBe(true)
    expect(isAdultOn('2008-02-29', '2026-02-28')).toBe(false)
    expect(isAdultOn('2008-02-29', '2026-03-01')).toBe(true)
  })

  it('clamps the cut-off when today is 29 February', () => {
    // date '2028-02-29' - interval '18 years' = 2010-02-28.
    expect(isAdultOn('2010-02-28', '2028-02-29')).toBe(true)
    expect(isAdultOn('2010-03-01', '2028-02-29')).toBe(false)
  })
})

describe('memberOtpSchema', () => {
  it('reads six digits typed with spaces or on an Urdu keyboard', () => {
    expect(memberOtpSchema.parse('۱۲۳ ۴۵۶')).toBe('123456')
  })

  it('refuses anything else', () => {
    expect(memberOtpSchema.safeParse('12345').success).toBe(false)
    expect(memberOtpSchema.safeParse(123456).success).toBe(false)
  })
})

describe('membershipReasonSchema', () => {
  it('accepts 3 to 1000 characters, tidied', () => {
    expect(membershipReasonSchema.parse('  needs   a clearer copy ')).toBe('needs a clearer copy')
  })

  it('refuses reasons that are too short or too long', () => {
    expect(membershipReasonSchema.safeParse('ab').success).toBe(false)
    expect(membershipReasonSchema.safeParse('x'.repeat(1001)).success).toBe(false)
  })
})

const ID = '6f1c2b8e-4a1d-4c2b-9b0e-2f5d6a7c8e90'

describe('officer forms', () => {
  it('applicationIdSchema needs a uuid', () => {
    expect(applicationIdSchema.parse({ applicationId: ID })).toEqual({ applicationId: ID })
    const refused = applicationIdSchema.safeParse({ applicationId: 'abc' })
    expect(refused.success).toBe(false)
    expect(refused.error?.issues[0]?.message).toBe(MEMBERSHIP_MESSAGE_KEYS.invalidRequest)
  })

  it('applicationDecisionSchema needs a uuid and a tidied reason the applicant will read', () => {
    expect(
      applicationDecisionSchema.parse({ applicationId: ID, reason: ' Photo  unclear ' }),
    ).toEqual({ applicationId: ID, reason: 'Photo unclear' })
    const refused = applicationDecisionSchema.safeParse({ applicationId: ID, reason: 'no' })
    expect(refused.error?.issues[0]).toMatchObject({
      path: ['reason'],
      message: MEMBERSHIP_MESSAGE_KEYS.reason,
    })
  })

  it('documentReviewSchema verifies without a note, dropping any note typed', () => {
    expect(
      documentReviewSchema.parse({ documentId: ID, decision: 'verified', note: 'looks fine' }),
    ).toEqual({ documentId: ID, decision: 'verified', note: null })
    expect(documentReviewSchema.parse({ documentId: ID, decision: 'verified' })).toEqual({
      documentId: ID,
      decision: 'verified',
      note: null,
    })
  })

  it('documentReviewSchema needs a note to reject, because the applicant reads it', () => {
    expect(
      documentReviewSchema.parse({ documentId: ID, decision: 'rejected', note: ' Too  dark ' }),
    ).toEqual({ documentId: ID, decision: 'rejected', note: 'Too dark' })
    for (const note of [undefined, '', 'ab']) {
      const refused = documentReviewSchema.safeParse({ documentId: ID, decision: 'rejected', note })
      expect(refused.error?.issues[0]).toMatchObject({
        path: ['note'],
        message: MEMBERSHIP_MESSAGE_KEYS.reason,
      })
    }
  })

  it('documentReviewSchema refuses other decisions and bad ids', () => {
    expect(documentReviewSchema.safeParse({ documentId: ID, decision: 'pending' }).success).toBe(
      false,
    )
    expect(documentReviewSchema.safeParse({ documentId: 'x', decision: 'verified' }).success).toBe(
      false,
    )
  })

  it('memberStatusSchema suspends or reinstates with a reason', () => {
    expect(
      memberStatusSchema.parse({ memberId: ID, status: 'suspended', reason: 'Dues unpaid' }),
    ).toEqual({ memberId: ID, status: 'suspended', reason: 'Dues unpaid' })
    expect(
      memberStatusSchema.safeParse({ memberId: ID, status: 'exited', reason: 'Left' }).success,
    ).toBe(false)
    expect(memberStatusSchema.safeParse({ memberId: ID, status: 'active' }).success).toBe(false)
  })
})
