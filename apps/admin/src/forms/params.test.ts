import { describe, expect, it } from 'vitest'
import { firstParam } from './params.ts'

describe('firstParam', () => {
  it('returns a single value as it is', () => {
    expect(firstParam('/staff')).toBe('/staff')
  })

  it('keeps only the first of a repeated parameter', () => {
    expect(firstParam(['/staff', '/other'])).toBe('/staff')
  })

  it('returns undefined when the parameter is missing', () => {
    expect(firstParam(undefined)).toBeUndefined()
    expect(firstParam([])).toBeUndefined()
  })
})
