import { describe, expect, it, vi } from 'vitest'
import { verifiedAssuranceLevels, type AssuranceClient } from './assurance.ts'

type Claims = Awaited<ReturnType<AssuranceClient['auth']['getClaims']>>
type Factors = Awaited<ReturnType<AssuranceClient['auth']['mfa']['listFactors']>>

function client(claims: unknown, factors: unknown): AssuranceClient {
  return {
    auth: {
      getClaims: vi.fn(async () => claims as Claims),
      mfa: { listFactors: vi.fn(async () => factors as Factors) },
    },
  }
}

const claimsAt = (aal: string) => ({ data: { claims: { aal } }, error: null })
const factorList = (all: ReadonlyArray<{ status: string; factor_type?: string }>) => ({
  data: {
    all,
    totp: all.filter((f) => f.status === 'verified' && (f.factor_type ?? 'totp') === 'totp'),
  },
  error: null,
})

describe('verifiedAssuranceLevels', () => {
  it('needs the authenticator step when the account has a verified factor and the session is aal1', async () => {
    const result = await verifiedAssuranceLevels(
      client(claimsAt('aal1'), factorList([{ status: 'verified' }])),
    )
    expect(result).toEqual({ ok: true, levels: { currentLevel: 'aal1', nextLevel: 'aal2' } })
  })

  it('stays at aal1 when the account has only unverified factors', async () => {
    const result = await verifiedAssuranceLevels(
      client(claimsAt('aal1'), factorList([{ status: 'unverified' }])),
    )
    expect(result).toEqual({ ok: true, levels: { currentLevel: 'aal1', nextLevel: 'aal1' } })
  })

  it('counts a verified factor of any type, not only TOTP', async () => {
    const result = await verifiedAssuranceLevels(
      client(claimsAt('aal1'), factorList([{ status: 'verified', factor_type: 'webauthn' }])),
    )
    expect(result).toEqual({ ok: true, levels: { currentLevel: 'aal1', nextLevel: 'aal2' } })
  })

  it('reports aal2 when the verified token says so', async () => {
    const result = await verifiedAssuranceLevels(
      client(claimsAt('aal2'), factorList([{ status: 'verified' }])),
    )
    expect(result).toEqual({ ok: true, levels: { currentLevel: 'aal2', nextLevel: 'aal2' } })
  })

  it('treats an unknown aal claim as no level', async () => {
    const result = await verifiedAssuranceLevels(client(claimsAt('aal9'), factorList([])))
    expect(result).toEqual({ ok: true, levels: { currentLevel: null, nextLevel: null } })
  })

  it('fails when the token cannot be verified, without asking for factors', async () => {
    const failing = client({ data: null, error: new Error('bad signature') }, factorList([]))
    const result = await verifiedAssuranceLevels(failing)
    expect(result.ok).toBe(false)
    expect(failing.auth.mfa.listFactors).not.toHaveBeenCalled()
  })

  it('fails when there is no session', async () => {
    const result = await verifiedAssuranceLevels(
      client({ data: null, error: null }, factorList([])),
    )
    expect(result.ok).toBe(false)
  })

  it('fails when the auth server cannot list the factors', async () => {
    const result = await verifiedAssuranceLevels(
      client(claimsAt('aal1'), { data: null, error: new Error('unreachable') }),
    )
    expect(result.ok).toBe(false)
  })
})
