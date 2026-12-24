import { describe, expect, test, vi } from 'vitest'
import { resolveLocale } from './locale.ts'

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NOT_FOUND')
  },
}))

describe('resolveLocale', () => {
  test.each(['en', 'ur', 'te'] as const)('returns the supported locale %s', async (locale) => {
    await expect(resolveLocale(Promise.resolve({ locale }))).resolves.toBe(locale)
  })

  test.each(['xx', 'EN', '', 'en-IN'])('answers 404 for %j', async (locale) => {
    await expect(resolveLocale(Promise.resolve({ locale }))).rejects.toThrow('NOT_FOUND')
  })
})
