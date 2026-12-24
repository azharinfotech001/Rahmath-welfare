import { describe, expect, test } from 'vitest'
import { INVALID_MOBILE_MESSAGE_KEY, indianMobileSchema } from './phone.ts'

describe('indianMobileSchema', () => {
  test.each([
    ['9876543210', '+919876543210'],
    ['+919876543210', '+919876543210'],
    ['919876543210', '+919876543210'],
    ['+91 98765 43210', '+919876543210'],
    ['91-98765-43210', '+919876543210'],
    ['  6000000000  ', '+916000000000'],
    ['9191234567', '+919191234567'],
    ['\u202a+91 98765 43210\u202c', '+919876543210'],
    ['\u200e+919876543210', '+919876543210'],
    ['98765\u201143210', '+919876543210'],
    ['98765\u201343210', '+919876543210'],
    ['98765\u00a043210', '+919876543210'],
    ['９８７６５４３２１０', '+919876543210'],
    ['۹۸۷۶۵۴۳۲۱۰', '+919876543210'],
    ['٩٨٧٦٥٤٣٢١٠', '+919876543210'],
  ])('accepts %j and normalises it to E.164 %s', (input, expected) => {
    expect(indianMobileSchema.parse(input)).toBe(expected)
  })

  test.each([
    ['a number starting with 5', '5876543210'],
    ['nine digits', '987654321'],
    ['eleven digits', '98765432101'],
    ['a leading zero', '09876543210'],
    ['letters', '98765abcde'],
    ['another country code', '+449876543210'],
    ['an empty string', ''],
    ['an input longer than 32 characters', `9876543210${' '.repeat(30)}`],
    ['Telugu digits, which are not used for phone numbers', '౯౮౭౬౫౪౩౨౧౦'],
  ])('rejects %s', (_label, input) => {
    expect(indianMobileSchema.safeParse(input).success).toBe(false)
  })

  test('rejects values that are not strings', () => {
    expect(indianMobileSchema.safeParse(9876543210).success).toBe(false)
  })

  test('reports a translatable message key, not English text', () => {
    const result = indianMobileSchema.safeParse('12345')
    expect(result.success).toBe(false)
    expect(result.error?.issues[0]?.message).toBe(INVALID_MOBILE_MESSAGE_KEY)
  })
})
