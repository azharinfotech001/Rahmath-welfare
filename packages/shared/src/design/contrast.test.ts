import { describe, expect, test } from 'vitest'
import { WCAG_AA_NORMAL_TEXT, contrastRatio } from './contrast.ts'
import { APPROVED_TEXT_PAIRS, neutrals, palette } from './tokens.ts'

describe('contrastRatio', () => {
  test('black on white is 21:1', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5)
  })

  test('is symmetric', () => {
    expect(contrastRatio(palette.navy, palette.white)).toBeCloseTo(
      contrastRatio(palette.white, palette.navy),
      10,
    )
  })

  test('accepts lowercase hex', () => {
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 10)
  })

  test.each(['red', '#FFF', '#GGGGGG', ''])('rejects the malformed colour %j', (colour) => {
    expect(() => contrastRatio(colour, '#FFFFFF')).toThrow(RangeError)
  })
})

describe('brand palette (spec section 1)', () => {
  test('matches the specification exactly', () => {
    expect(palette).toEqual({
      emerald: '#075E45',
      navy: '#102A43',
      gold: '#D4AF6A',
      offWhite: '#F8FAF8',
      white: '#FFFFFF',
    })
  })

  test.each(APPROVED_TEXT_PAIRS.map((pair) => [pair.name, pair] as const))(
    'approved text pair %s meets WCAG AA (4.5:1)',
    (_name, pair) => {
      expect(contrastRatio(pair.foreground, pair.background)).toBeGreaterThanOrEqual(
        WCAG_AA_NORMAL_TEXT,
      )
    },
  )

  test('adds exactly two derived neutrals: slate for secondary text and a border line', () => {
    expect(neutrals).toEqual({ slate: '#486581', line: '#D9E2EC' })
  })

  test('slate secondary text is approved on white and off-white', () => {
    const slatePairs = APPROVED_TEXT_PAIRS.filter((pair) => pair.foreground === neutrals.slate)
    expect(slatePairs.map((pair) => pair.background).sort()).toEqual(
      [palette.offWhite, palette.white].sort(),
    )
  })

  test('the border line colour is never approved for text', () => {
    expect(APPROVED_TEXT_PAIRS.some((pair) => pair.foreground === neutrals.line)).toBe(false)
  })

  test('gold text on white fails contrast and is not an approved pair', () => {
    expect(contrastRatio(palette.gold, palette.white)).toBeLessThan(3)
    expect(
      APPROVED_TEXT_PAIRS.some(
        (pair) => pair.foreground === palette.gold && pair.background === palette.white,
      ),
    ).toBe(false)
  })
})
