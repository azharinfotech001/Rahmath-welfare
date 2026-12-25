import { describe, expect, test } from 'vitest'
import { Constants } from '../database/types.ts'
import {
  DIRECTLY_GRANTABLE_ROLES,
  STAFF_MESSAGE_KEYS,
  STAFF_ROLES,
  newPasswordSchema,
  roleChangeSchema,
  signInSchema,
  staffInviteSchema,
  staffReasonSchema,
  staffStatusSchema,
  superAdminChangeSchema,
  superAdminDecisionSchema,
  totpCodeSchema,
} from './staff.ts'

const USER = '3f0f8f6e-2b1c-4d2e-9a1b-7c6d5e4f3a2b'
const firstMessage = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0]?.message

describe('staff roles', () => {
  test('match the database enum exactly, in order', () => {
    expect(STAFF_ROLES).toEqual(Constants.public.Enums.app_role)
  })

  test('super admin is never granted directly; it needs a second super admin', () => {
    expect(DIRECTLY_GRANTABLE_ROLES).not.toContain('super_admin')
    expect(DIRECTLY_GRANTABLE_ROLES).toHaveLength(STAFF_ROLES.length - 1)
  })
})

describe('signInSchema', () => {
  test('normalises the email and keeps the password exactly as typed', () => {
    expect(signInSchema.parse({ email: '  Staff@Example.COM ', password: ' secret ' })).toEqual({
      email: 'staff@example.com',
      password: ' secret ',
    })
  })

  test.each([
    [{ email: 'not-an-email', password: 'x' }, STAFF_MESSAGE_KEYS.email],
    [{ email: 'a@example.com', password: '' }, STAFF_MESSAGE_KEYS.passwordRequired],
    [{ email: 'a@example.com', password: 'x'.repeat(201) }, STAFF_MESSAGE_KEYS.passwordRequired],
    [{ email: null, password: 'x' }, STAFF_MESSAGE_KEYS.email],
  ])('refuses %j', (input, key) => {
    expect(firstMessage(signInSchema.safeParse(input))).toBe(key)
  })
})

describe('totpCodeSchema', () => {
  test.each(['123456', ' 123 456 ', '١٢٣٤٥٦', '۱۲۳۴۵۶'])('accepts %j as 123456', (code) => {
    expect(totpCodeSchema.parse(code)).toBe('123456')
  })

  test.each(['12345', '1234567', 'abcdef', '', null])('refuses %j', (code) => {
    expect(firstMessage(totpCodeSchema.safeParse(code))).toBe(STAFF_MESSAGE_KEYS.totpCode)
  })
})

describe('newPasswordSchema', () => {
  test('accepts a long password with lower case, upper case and digits', () => {
    expect(
      newPasswordSchema.parse({ password: 'Karimnagar2026', confirmation: 'Karimnagar2026' }),
    ).toEqual({ password: 'Karimnagar2026', confirmation: 'Karimnagar2026' })
  })

  test.each([
    ['Short1A', 'Short1A', STAFF_MESSAGE_KEYS.passwordWeak],
    ['alllowercase2026', 'alllowercase2026', STAFF_MESSAGE_KEYS.passwordWeak],
    ['ALLUPPERCASE2026', 'ALLUPPERCASE2026', STAFF_MESSAGE_KEYS.passwordWeak],
    ['NoDigitsAtAllHere', 'NoDigitsAtAllHere', STAFF_MESSAGE_KEYS.passwordWeak],
    ['Karimnagar2026', 'Karimnagar2027', STAFF_MESSAGE_KEYS.passwordMismatch],
  ])('refuses %j / %j', (password, confirmation, key) => {
    expect(firstMessage(newPasswordSchema.safeParse({ password, confirmation }))).toBe(key)
  })
})

describe('staffReasonSchema', () => {
  test('trims the reason', () => {
    expect(staffReasonSchema.parse('  Joined the finance team  ')).toBe('Joined the finance team')
  })

  test.each(['', '  ab ', 'x'.repeat(301)])('refuses %j', (reason) => {
    expect(firstMessage(staffReasonSchema.safeParse(reason))).toBe(STAFF_MESSAGE_KEYS.reason)
  })
})

describe('staffInviteSchema', () => {
  test('normalises the invitation and drops an empty designation', () => {
    expect(
      staffInviteSchema.parse({
        email: ' New.Staff@Example.com',
        fullName: '  Ayesha  Begum ',
        designation: '  ',
      }),
    ).toEqual({ email: 'new.staff@example.com', fullName: 'Ayesha Begum', designation: null })
  })

  test('keeps a designation, with its spaces collapsed', () => {
    expect(
      staffInviteSchema.parse({
        email: 'a@example.com',
        fullName: 'Ayesha',
        designation: ' Membership   officer ',
      }).designation,
    ).toBe('Membership officer')
  })

  test.each([
    [{ email: 'x', fullName: 'Ayesha', designation: '' }, STAFF_MESSAGE_KEYS.email],
    [{ email: 'a@example.com', fullName: ' ', designation: '' }, STAFF_MESSAGE_KEYS.fullName],
    [
      { email: 'a@example.com', fullName: 'x'.repeat(121), designation: '' },
      STAFF_MESSAGE_KEYS.fullName,
    ],
    [
      { email: 'a@example.com', fullName: 'Ayesha', designation: 'x'.repeat(121) },
      STAFF_MESSAGE_KEYS.designation,
    ],
  ])('refuses %j', (input, key) => {
    expect(firstMessage(staffInviteSchema.safeParse(input))).toBe(key)
  })
})

describe('roleChangeSchema', () => {
  test('accepts a directly grantable role', () => {
    expect(
      roleChangeSchema.parse({ userId: USER, role: 'auditor', reason: 'Annual audit' }),
    ).toEqual({ userId: USER, role: 'auditor', reason: 'Annual audit' })
  })

  test.each([
    [{ userId: USER, role: 'super_admin', reason: 'Promotion' }, STAFF_MESSAGE_KEYS.role],
    [{ userId: USER, role: 'owner', reason: 'Promotion' }, STAFF_MESSAGE_KEYS.role],
    [{ userId: 'not-a-uuid', role: 'auditor', reason: 'Audit' }, STAFF_MESSAGE_KEYS.invalidRequest],
  ])('refuses %j', (input, key) => {
    expect(firstMessage(roleChangeSchema.safeParse(input))).toBe(key)
  })
})

describe('staffStatusSchema', () => {
  test.each([
    ['true', true],
    ['false', false],
  ])('reads makeActive=%j as %j', (makeActive, expected) => {
    expect(
      staffStatusSchema.parse({ userId: USER, makeActive, reason: 'Left the society' }),
    ).toEqual({ userId: USER, makeActive: expected, reason: 'Left the society' })
  })

  test('refuses anything else', () => {
    expect(
      firstMessage(staffStatusSchema.safeParse({ userId: USER, makeActive: 'yes', reason: 'Why' })),
    ).toBe(STAFF_MESSAGE_KEYS.invalidRequest)
  })
})

describe('super admin changes', () => {
  test('a request names a person, grant or revoke, and a reason', () => {
    expect(
      superAdminChangeSchema.parse({ userId: USER, change: 'grant', reason: 'Second custodian' }),
    ).toEqual({ userId: USER, change: 'grant', reason: 'Second custodian' })
    expect(
      firstMessage(
        superAdminChangeSchema.safeParse({ userId: USER, change: 'promote', reason: 'Why not' }),
      ),
    ).toBe(STAFF_MESSAGE_KEYS.invalidRequest)
  })

  test('a decision names the request and a reason', () => {
    expect(
      superAdminDecisionSchema.parse({ requestId: USER, reason: 'Agreed at meeting' }),
    ).toEqual({ requestId: USER, reason: 'Agreed at meeting' })
    expect(
      firstMessage(superAdminDecisionSchema.safeParse({ requestId: USER, reason: 'no' })),
    ).toBe(STAFF_MESSAGE_KEYS.reason)
  })
})
