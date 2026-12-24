import { describe, expect, test } from 'vitest'
import { SECURITY_HEADERS } from './headers.ts'

const ONE_YEAR_SECONDS = 31_536_000
const byName = new Map(SECURITY_HEADERS.map(({ key, value }) => [key.toLowerCase(), value]))

describe('static security headers', () => {
  test('declares each header once', () => {
    expect(byName.size).toBe(SECURITY_HEADERS.length)
  })

  test('enforces HTTPS for at least a year, without HSTS preload until the domain is decided', () => {
    const hsts = byName.get('strict-transport-security') ?? ''
    const maxAge = Number(/max-age=(\d+)/.exec(hsts)?.[1])
    expect(maxAge).toBeGreaterThanOrEqual(ONE_YEAR_SECONDS)
    expect(hsts).toContain('includeSubDomains')
    expect(hsts).not.toContain('preload')
  })

  test('stops MIME sniffing, framing and cross-origin window access', () => {
    expect(byName.get('x-content-type-options')).toBe('nosniff')
    expect(byName.get('x-frame-options')).toBe('DENY')
    expect(byName.get('cross-origin-opener-policy')).toBe('same-origin')
  })

  test('sends only the origin to other sites', () => {
    expect(byName.get('referrer-policy')).toBe('strict-origin-when-cross-origin')
  })

  test.each(['camera', 'microphone', 'geolocation', 'payment', 'usb'])(
    'turns off the %s browser feature',
    (feature) => {
      expect(byName.get('permissions-policy')).toContain(`${feature}=()`)
    },
  )

  test('leaves the Content-Security-Policy to the per-request proxy', () => {
    expect(byName.has('content-security-policy')).toBe(false)
  })
})
