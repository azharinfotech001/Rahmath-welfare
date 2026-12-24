/** 128 bits of randomness, as the CSP specification recommends for nonces. */
const NONCE_BYTES = 16
const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/

export interface CspOptions {
  /** `next dev` needs eval (React debugging) and inline styles (error overlay). */
  readonly isDevelopment: boolean
  readonly isHttps: boolean
}

export function createNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(NONCE_BYTES))
  return btoa(String.fromCharCode(...bytes))
}

/**
 * The per-request Content-Security-Policy. Scripts run only with this request's nonce
 * ('strict-dynamic' lets Next.js load its own chunks), and nothing loads from another origin:
 * the site has no third-party scripts, fonts, images or analytics.
 */
export function buildContentSecurityPolicy(nonce: string, options: CspOptions): string {
  if (!BASE64.test(nonce)) {
    throw new RangeError('A CSP nonce must be a base64 string')
  }
  const scriptSources = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    ...(options.isDevelopment ? ["'unsafe-eval'"] : []),
  ]
  const styleSources = ["'self'", options.isDevelopment ? "'unsafe-inline'" : `'nonce-${nonce}'`]
  return [
    "default-src 'self'",
    `script-src ${scriptSources.join(' ')}`,
    `style-src ${styleSources.join(' ')}`,
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(options.isHttps ? ['upgrade-insecure-requests'] : []),
  ].join('; ')
}
