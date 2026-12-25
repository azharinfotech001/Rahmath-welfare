import { describe, expect, test } from 'vitest'
import {
  decideAccess,
  needsAuthenticatorStep,
  pathWithNext,
  safeNextPath,
  type SessionLevel,
} from './access.ts'

const allow = { kind: 'allow' }
const to = (location: string) => ({ kind: 'redirect', location })

describe('decideAccess', () => {
  test.each<[string, SessionLevel, unknown]>([
    // Signed out: only sign-in and the invitation link.
    ['/sign-in', 'anonymous', allow],
    ['/auth/confirm', 'anonymous', allow],
    ['/', 'anonymous', to('/sign-in')],
    ['/staff', 'anonymous', to('/sign-in?next=%2Fstaff')],
    ['/staff/abc', 'anonymous', to('/sign-in?next=%2Fstaff%2Fabc')],
    ['/mfa', 'anonymous', to('/sign-in')],
    ['/set-password', 'anonymous', to('/sign-in')],
    // Password only (aal1): the authenticator step and setting a first password, nothing else.
    ['/mfa', 'aal1', allow],
    ['/set-password', 'aal1', allow],
    ['/sign-in', 'aal1', allow],
    ['/', 'aal1', to('/mfa')],
    ['/staff', 'aal1', to('/mfa?next=%2Fstaff')],
    ['/super-admin-requests', 'aal1', to('/mfa?next=%2Fsuper-admin-requests')],
    // With the authenticator code (aal2): everything; sign-in and MFA send you home.
    ['/', 'aal2', allow],
    ['/staff', 'aal2', allow],
    ['/set-password', 'aal2', allow],
    ['/sign-in', 'aal2', to('/')],
    ['/mfa', 'aal2', to('/')],
    ['/auth/confirm', 'aal2', allow],
  ])('%s at %s', (path, level, expected) => {
    expect(decideAccess(path, level)).toEqual(expected)
  })

  test('matches whole path segments only', () => {
    expect(decideAccess('/sign-in-elsewhere', 'anonymous')).toEqual(
      to('/sign-in?next=%2Fsign-in-elsewhere'),
    )
    expect(decideAccess('/mfa/extra', 'aal1')).toEqual(allow)
  })
})

describe('safeNextPath', () => {
  test.each([
    '/',
    '/staff',
    '/staff/3f0f8f6e-2b1c-4d2e-9a1b-7c6d5e4f3a2b',
    '/super-admin-requests',
  ])('keeps %j', (path) => {
    expect(safeNextPath(path)).toBe(path)
  })

  test.each([
    null,
    undefined,
    '',
    'staff',
    '//evil.example',
    '/\\evil.example',
    'https://evil.example/',
    '/staff?x=1',
    '/staff#x',
    '/sign-in',
    '/mfa',
    `/${'a'.repeat(300)}`,
  ])('replaces %j with the home page', (path) => {
    expect(safeNextPath(path)).toBe('/')
  })
})

describe('pathWithNext', () => {
  test('adds a safe return path', () => {
    expect(pathWithNext('/mfa', '/staff/abc')).toBe('/mfa?next=%2Fstaff%2Fabc')
  })

  test('leaves the parameter out for the home page', () => {
    expect(pathWithNext('/mfa', '/')).toBe('/mfa')
  })

  test('drops an unsafe return path', () => {
    expect(pathWithNext('/mfa', 'https://evil.example/')).toBe('/mfa')
  })
})

describe('needsAuthenticatorStep', () => {
  test('is needed when the account has an authenticator this session has not used', () => {
    expect(needsAuthenticatorStep({ currentLevel: 'aal1', nextLevel: 'aal2' })).toBe(true)
  })

  test.each([
    ['the code was entered', 'aal2', 'aal2'],
    ['the account has no authenticator yet', 'aal1', 'aal1'],
    ['there is no session', null, null],
  ])('is not needed when %s', (_label, currentLevel, nextLevel) => {
    expect(needsAuthenticatorStep({ currentLevel, nextLevel })).toBe(false)
  })
})
