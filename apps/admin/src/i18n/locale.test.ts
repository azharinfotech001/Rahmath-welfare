import { describe, expect, test } from 'vitest'
import { LOCALE_COOKIE, localeCookieOptions, resolveLocale } from './locale.ts'

describe('resolveLocale', () => {
  test.each([
    ['en', 'en'],
    ['ur', 'ur'],
    ['te', 'te'],
    ['fr', 'en'],
    ['', 'en'],
    [undefined, 'en'],
  ])('%j becomes %j', (value, expected) => {
    expect(resolveLocale(value)).toBe(expected)
  })
})

describe('the language cookie', () => {
  test('has a fixed name', () => {
    expect(LOCALE_COOKIE).toBe('rahmath_admin_locale')
  })

  test('is not readable by scripts, and is secure on https', () => {
    expect(localeCookieOptions(true)).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      path: '/',
      maxAge: 31_536_000,
    })
    expect(localeCookieOptions(false).secure).toBe(false)
  })
})
