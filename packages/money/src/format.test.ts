import { assert, integer, property } from 'fast-check'
import { describe, expect, test } from 'vitest'
import { formatINR, parseINR } from './format.ts'
import { toPaise } from './paise.ts'

describe('formatINR', () => {
  test.each([
    [0, '₹0.00'],
    [1, '₹0.01'],
    [99, '₹0.99'],
    [100, '₹1.00'],
    [99_999, '₹999.99'],
    [100_000, '₹1,000.00'],
    [6_000_000, '₹60,000.00'],
    [12_345_678, '₹1,23,456.78'],
    [10_000_000, '₹1,00,000.00'],
    [1_000_000_000, '₹1,00,00,000.00'],
    [Number.MAX_SAFE_INTEGER, '₹9,00,71,99,25,47,409.91'],
  ])('formats %s paise as %s with Indian grouping', (paise, expected) => {
    expect(formatINR(toPaise(paise))).toBe(expected)
  })

  test('uses Western digits only, whatever the runtime locale', () => {
    expect(formatINR(toPaise(12_345_678))).toMatch(/^₹[0-9,]+\.[0-9]{2}$/)
  })

  test('refuses a value that is not valid paise', () => {
    // Runtime guard for callers that bypass the type system, such as raw JSON.
    expect(() => formatINR(1.5 as never)).toThrow(RangeError)
    expect(() => formatINR(-100 as never)).toThrow(RangeError)
  })
})

describe('parseINR', () => {
  test.each([
    ['₹1,23,456.78', 12_345_678],
    ['1234', 123_400],
    ['1,234.5', 123_450],
    ['0.01', 1],
    ['₹ 60,000', 6_000_000],
    ['12,34,567.00', 123_456_700],
    ['  500  ', 50_000],
  ])('parses %j as %s paise', (input, expected) => {
    expect(parseINR(input)).toBe(expected)
  })

  test.each([
    ['an empty string', ''],
    ['letters', 'abc'],
    ['a negative amount', '-5'],
    ['more than two decimal places', '1.234'],
    ['Western thousands grouping', '1,234,567'],
    ['a misplaced comma', '12,34'],
    ['a trailing decimal point', '5.'],
    ['two decimal points', '1.2.3'],
    ['an amount beyond the safe integer range', '99999999999999999'],
    ['one paisa beyond the safe integer range', '90071992547409.92'],
    ['a grouped amount with leading zeros', '00,001'],
    ['a grouped amount starting with zero', '01,23,456'],
    ['grouped zeros', '0,00,000'],
    ['a plain amount with a leading zero', '007'],
    ['a bare decimal fraction', '.5'],
    ['exponent notation', '1e3'],
    ['a doubled rupee symbol', '₹₹5'],
    ['a negative sign before the symbol', '-₹5'],
    ['a space inside the number', '1 000'],
    ['Devanagari digits', '१२३'],
    ['Rs prefix', 'Rs 500'],
    ['an input longer than any valid amount', '1'.repeat(40)],
  ])('rejects %s', (_label, input) => {
    expect(() => parseINR(input)).toThrow(RangeError)
  })

  test('accepts the largest safe amount exactly', () => {
    expect(parseINR('90071992547409.91')).toBe(Number.MAX_SAFE_INTEGER)
  })

  test('accepts zero (positive-amount rules belong to each form schema)', () => {
    expect(parseINR('0')).toBe(0)
    expect(parseINR('0.50')).toBe(50)
  })

  test('does not echo very long input back in the error message', () => {
    const long = '9'.repeat(100_000)
    expect(() => parseINR(long)).toThrow(/^Not a valid rupee amount: "9{32}…"$/)
  })

  test('round-trips every valid paise value through formatINR', () => {
    assert(
      property(integer({ min: 0, max: Number.MAX_SAFE_INTEGER }), (value) => {
        const paise = toPaise(value)
        expect(parseINR(formatINR(paise))).toBe(paise)
      }),
    )
  })
})
