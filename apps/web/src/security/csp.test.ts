import { describe, expect, test } from 'vitest'
import { buildContentSecurityPolicy, createNonce } from './csp.ts'

const NONCE = 'bm9uY2Utdmx1ZQ=='
const PRODUCTION = { isDevelopment: false, isHttps: true }

function directives(policy: string): ReadonlyMap<string, string> {
  return new Map(
    policy
      .split(';')
      .map((directive) => directive.trim())
      .filter(Boolean)
      .map((directive) => {
        const [name = '', ...values] = directive.split(/\s+/)
        return [name, values.join(' ')]
      }),
  )
}

describe('buildContentSecurityPolicy', () => {
  test('allows scripts only from this site and the per-request nonce', () => {
    const csp = directives(buildContentSecurityPolicy(NONCE, PRODUCTION))
    expect(csp.get('script-src')).toBe(`'self' 'nonce-${NONCE}' 'strict-dynamic'`)
  })

  test('never allows inline or eval scripts in production', () => {
    const policy = buildContentSecurityPolicy(NONCE, PRODUCTION)
    expect(policy).not.toContain("'unsafe-inline'")
    expect(policy).not.toContain("'unsafe-eval'")
  })

  test('requires the nonce for inline styles in production', () => {
    const csp = directives(buildContentSecurityPolicy(NONCE, PRODUCTION))
    expect(csp.get('style-src')).toBe(`'self' 'nonce-${NONCE}'`)
  })

  test('loads everything else from this site only, with no third-party origins', () => {
    const csp = directives(buildContentSecurityPolicy(NONCE, PRODUCTION))
    expect(csp.get('default-src')).toBe("'self'")
    expect(csp.get('font-src')).toBe("'self'")
    expect(csp.get('img-src')).toBe("'self' data: blob:")
    expect(csp.get('connect-src')).toBe("'self'")
    expect(buildContentSecurityPolicy(NONCE, PRODUCTION)).not.toMatch(/https?:\/\//)
  })

  test('blocks framing, plugins, base-tag hijacking and foreign form targets', () => {
    const csp = directives(buildContentSecurityPolicy(NONCE, PRODUCTION))
    expect(csp.get('frame-ancestors')).toBe("'none'")
    expect(csp.get('object-src')).toBe("'none'")
    expect(csp.get('base-uri')).toBe("'self'")
    expect(csp.get('form-action')).toBe("'self'")
  })

  test('upgrades insecure requests only when the site is served over HTTPS', () => {
    expect(
      directives(buildContentSecurityPolicy(NONCE, PRODUCTION)).has('upgrade-insecure-requests'),
    ).toBe(true)
    const overHttp = buildContentSecurityPolicy(NONCE, { isDevelopment: false, isHttps: false })
    expect(directives(overHttp).has('upgrade-insecure-requests')).toBe(false)
  })

  test('development adds eval and inline styles for React debugging only', () => {
    const csp = directives(
      buildContentSecurityPolicy(NONCE, { isDevelopment: true, isHttps: false }),
    )
    expect(csp.get('script-src')).toContain("'unsafe-eval'")
    expect(csp.get('style-src')).toBe("'self' 'unsafe-inline'")
  })

  test.each(["abc'; script-src *", 'a b', '', 'nonce\n'])(
    'rejects the nonce %j, which could break out of the header',
    (nonce) => {
      expect(() => buildContentSecurityPolicy(nonce, PRODUCTION)).toThrow(RangeError)
    },
  )
})

describe('createNonce', () => {
  test('is base64 encoding at least 128 random bits', () => {
    const nonce = createNonce()
    expect(nonce).toMatch(/^[A-Za-z0-9+/]+={0,2}$/)
    expect(atob(nonce).length).toBeGreaterThanOrEqual(16)
  })

  test('is different on every call', () => {
    const nonces = new Set(Array.from({ length: 50 }, () => createNonce()))
    expect(nonces.size).toBe(50)
  })
})
