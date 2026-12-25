import { describe, expect, test } from 'vitest'
import { formatDate, indiaToday } from './format.ts'

const MIDDAY_24_DEC_2026 = new Date('2026-12-24T06:30:00Z')
const NON_LATIN_DIGITS = /[\u0660-\u0669\u06F0-\u06F9\u0C66-\u0C6F]/

describe('formatDate', () => {
  test('short style is DD/MM/YYYY', () => {
    expect(formatDate(MIDDAY_24_DEC_2026, 'en', 'short')).toBe('24/12/2026')
  })

  test('short style is identical in every locale', () => {
    expect(formatDate(MIDDAY_24_DEC_2026, 'ur', 'short')).toBe('24/12/2026')
    expect(formatDate(MIDDAY_24_DEC_2026, 'te', 'short')).toBe('24/12/2026')
  })

  test('uses India time: 19:00 UTC on 24 December is already 25 December in India', () => {
    expect(formatDate(new Date('2026-12-24T19:00:00Z'), 'en', 'short')).toBe('25/12/2026')
  })

  test('long English style puts the day first', () => {
    expect(formatDate(MIDDAY_24_DEC_2026, 'en', 'long')).toBe('24 December 2026')
  })

  test.each(['ur', 'te'] as const)(
    'long %s style uses its own month name with Western digits',
    (locale) => {
      const text = formatDate(MIDDAY_24_DEC_2026, locale, 'long')
      expect(text).toContain('24')
      expect(text).toContain('2026')
      expect(text).not.toContain('December')
      expect(text).not.toMatch(NON_LATIN_DIGITS)
    },
  )

  test('formats the same locale repeatedly with the same result', () => {
    const first = formatDate(MIDDAY_24_DEC_2026, 'te', 'long')
    expect(formatDate(MIDDAY_24_DEC_2026, 'te', 'long')).toBe(first)
  })

  test('accepts an ISO date string', () => {
    expect(formatDate('2026-12-24', 'en', 'short')).toBe('24/12/2026')
  })

  test.each([
    ['2026-12-24T19:00:00Z', '25/12/2026'],
    ['2026-12-24T19:00:00+00:00', '25/12/2026'],
    ['2026-12-24T23:30:00+05:30', '24/12/2026'],
    ['2026-12-24T19:00:00.123456+00:00', '25/12/2026'],
  ])('accepts the timestamp %s with an explicit offset', (input, expected) => {
    expect(formatDate(input, 'en', 'short')).toBe(expected)
  })

  test.each([
    ['text', 'not-a-date'],
    ['an impossible day', '2026-02-30'],
    ['an impossible month', '2026-13-01'],
    ['31 April', '2026-04-31'],
    ['an ambiguous slash date', '12/11/2026'],
    ['a year alone', '2026'],
    ['a timestamp without an offset, read in device time', '2026-12-24T23:00:00'],
    ['an impossible day in a timestamp', '2026-02-30T10:00:00Z'],
    ['a year before 1900', '0999-01-01'],
    ['an empty string', ''],
  ])('rejects %s', (_label, input) => {
    expect(() => formatDate(input, 'en', 'short')).toThrow(RangeError)
  })

  test('accepts 29 February in a leap year only', () => {
    expect(formatDate('2028-02-29', 'en', 'short')).toBe('29/02/2028')
    expect(() => formatDate('2027-02-29', 'en', 'short')).toThrow(RangeError)
  })

  test('rejects an invalid Date object', () => {
    expect(() => formatDate(new Date(Number.NaN), 'en', 'short')).toThrow(RangeError)
  })

  test('rejects a Date object outside the supported years', () => {
    expect(() => formatDate(new Date(Date.UTC(999, 0, 1)), 'en', 'short')).toThrow(RangeError)
  })
})

describe('indiaToday', () => {
  test('is the calendar date in India, which is ahead of UTC', () => {
    expect(indiaToday(new Date('2026-12-24T18:29:59Z'))).toBe('2026-12-24')
    expect(indiaToday(new Date('2026-12-24T18:30:00Z'))).toBe('2026-12-25')
  })

  test('is an ISO date with Latin digits', () => {
    expect(indiaToday(new Date('2027-01-05T00:00:00Z'))).toBe('2027-01-05')
  })
})
