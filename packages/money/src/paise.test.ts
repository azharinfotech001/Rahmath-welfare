import { describe, expect, test } from 'vitest'
import { isPaise, toPaise } from './paise.ts'

describe('isPaise', () => {
  test.each([0, 1, 100, 6_000_000, Number.MAX_SAFE_INTEGER])('accepts %s', (value) => {
    expect(isPaise(value)).toBe(true)
  })

  test.each([
    ['a fraction', 1.5],
    ['a negative number', -1],
    ['NaN', Number.NaN],
    ['Infinity', Number.POSITIVE_INFINITY],
    ['an unsafe integer', Number.MAX_SAFE_INTEGER + 1],
    ['negative zero', -0],
    ['a numeric string', '100'],
    ['a bigint', 100n],
    ['null', null],
    ['undefined', undefined],
  ])('rejects %s', (_label, value) => {
    expect(isPaise(value)).toBe(false)
  })
})

describe('toPaise', () => {
  test('returns the same integer, typed as Paise', () => {
    expect(toPaise(12_345)).toBe(12_345)
  })

  test('throws a RangeError naming the bad value', () => {
    expect(() => toPaise(1.5)).toThrow(RangeError)
    expect(() => toPaise(1.5)).toThrow('1.5')
  })

  test('throws a TypeError for non-numbers', () => {
    expect(() => toPaise('100')).toThrow(TypeError)
  })
})
