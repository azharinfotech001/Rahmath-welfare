import { describe, expect, it } from 'vitest'
import { invitationToken } from './token.ts'

const HASH = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8'

describe('invitationToken', () => {
  it('returns the token hash of an invitation link', () => {
    expect(invitationToken(HASH, 'invite')).toBe(HASH)
  })

  it.each([
    ['another link type', HASH, 'recovery'],
    ['no type', HASH, undefined],
    ['no token', undefined, 'invite'],
    ['a short token', 'abc', 'invite'],
    ['a token with other characters', `${HASH}&next=//evil`, 'invite'],
  ])('refuses %s', (_label, tokenHash, type) => {
    expect(invitationToken(tokenHash, type)).toBeNull()
  })
})
