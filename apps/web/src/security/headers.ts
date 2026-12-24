export interface ResponseHeader {
  readonly key: string
  readonly value: string
}

const TWO_YEARS_SECONDS = 63_072_000

/**
 * Headers sent with every response (next.config.ts). HSTS preload is left out on purpose:
 * it is hard to undo, and the production domain is not decided yet (open question O9).
 */
export const SECURITY_HEADERS: readonly ResponseHeader[] = [
  { key: 'Strict-Transport-Security', value: `max-age=${TWO_YEARS_SECONDS}; includeSubDomains` },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
]
