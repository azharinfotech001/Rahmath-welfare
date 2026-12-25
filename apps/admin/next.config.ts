import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'
import { SECURITY_HEADERS } from '@rahmath/shared/security'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')

/** The admin app is never indexed, and its pages hold staff and member data: never cached. */
const ADMIN_HEADERS = [
  ...SECURITY_HEADERS,
  { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
  { key: 'Cache-Control', value: 'no-store' },
]

// Supabase settings are read at run time (src/env.ts), never inlined into a build, and the
// browser never talks to Supabase: every call goes through this server.
const nextConfig: NextConfig = {
  // Internal packages ship TypeScript source (ADR-0001).
  transpilePackages: ['@rahmath/shared', '@rahmath/ui-web'],
  poweredByHeader: false,
  reactStrictMode: true,
  productionBrowserSourceMaps: false,
  images: { unoptimized: true },
  // The Content-Security-Policy is set per request, with a nonce, in src/proxy.ts.
  async headers() {
    return [{ source: '/:path*', headers: ADMIN_HEADERS }]
  },
}

export default withNextIntl(nextConfig)
