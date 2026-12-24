import { describe, expect, test } from 'vitest'
import { DEFAULT_LOCALE, LOCALES, LOCALE_META, getDirection, isLocale } from './locales.ts'

describe('locales', () => {
  test('supports English, Urdu and Telugu, with English as the default', () => {
    expect(LOCALES).toEqual(['en', 'ur', 'te'])
    expect(DEFAULT_LOCALE).toBe('en')
  })

  test('Urdu is right-to-left; English and Telugu are left-to-right', () => {
    expect(getDirection('ur')).toBe('rtl')
    expect(getDirection('en')).toBe('ltr')
    expect(getDirection('te')).toBe('ltr')
  })

  test('uses Indian language tags for the html lang attribute', () => {
    expect(LOCALES.map((locale) => LOCALE_META[locale].htmlLang)).toEqual([
      'en-IN',
      'ur-IN',
      'te-IN',
    ])
  })

  test('names each language in its own script', () => {
    expect(LOCALE_META.ur.nativeName).toBe('اردو')
    expect(LOCALE_META.te.nativeName).toBe('తెలుగు')
  })

  test('marks Urdu and Telugu translations as drafts until human review (OPEN-QUESTIONS S12)', () => {
    expect(LOCALE_META.en.translationStatus).toBe('source')
    expect(LOCALE_META.ur.translationStatus).toBe('draft')
    expect(LOCALE_META.te.translationStatus).toBe('draft')
  })

  test.each([
    ['en', true],
    ['ur', true],
    ['te', true],
    ['hi', false],
    ['EN', false],
    ['', false],
  ])('isLocale(%j) is %s', (value, expected) => {
    expect(isLocale(value)).toBe(expected)
  })
})
