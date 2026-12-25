import { describe, expect, it } from 'vitest'
import { base32Decode, totp } from './totp.ts'

// RFC 6238 appendix B: the SHA-1 secret is the ASCII string "12345678901234567890".
const RFC_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'

describe('totp', () => {
  it.each([
    [59, '94287082'],
    [1_111_111_109, '07081804'],
    [1_234_567_890, '89005924'],
    [2_000_000_000, '69279037'],
  ])('matches the RFC 6238 test vector at %i seconds', (seconds, expected) => {
    expect(totp(RFC_SECRET, seconds * 1000, 8)).toBe(expected)
  })

  it('gives six digits by default', () => {
    expect(totp(RFC_SECRET, 59_000)).toBe('287082')
  })
})

describe('base32Decode', () => {
  it('ignores spaces, padding and case', () => {
    expect(base32Decode('gezd gnbv====').toString('ascii')).toBe('12345')
  })

  it('rejects characters outside the alphabet', () => {
    expect(() => base32Decode('ABC1')).toThrow('Not a base32 character: 1')
  })
})
