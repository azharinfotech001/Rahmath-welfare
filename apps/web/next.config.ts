import type { NextConfig } from 'next'
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants'
import createNextIntlPlugin from 'next-intl/plugin'
import { parseEnvironment } from './src/env.ts'
import { SECURITY_HEADERS } from '@rahmath/shared/security'

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts')
const BUILD_PHASES = new Set([PHASE_PRODUCTION_BUILD, PHASE_DEVELOPMENT_SERVER])

const nextConfig: NextConfig = {
  // Internal packages ship TypeScript source (ADR-0001).
  transpilePackages: ['@rahmath/shared', '@rahmath/ui-web'],
  poweredByHeader: false,
  reactStrictMode: true,
  productionBrowserSourceMaps: false,
  // No images yet: keep the /_next/image optimizer endpoint switched off until there are.
  images: { unoptimized: true },
  // Member documents are up to 5 MiB (ADR-0009); the form adds a little around the file. The
  // upload action checks the real size again before anything is stored.
  experimental: { serverActions: { bodySizeLimit: '6mb' } },
  // The Content-Security-Policy is set per request, with a nonce, in src/proxy.ts.
  async headers() {
    return [{ source: '/:path*', headers: [...SECURITY_HEADERS] }]
  },
}

/**
 * The site URL and the indexing flag are both fixed when the app is built (NEXT_PUBLIC_*
 * is always inlined; SITE_INDEXABLE is inlined here), so pages, robots.txt and the sitemap
 * can never disagree. An invalid value stops the build or the dev server.
 */
export default function config(phase: string): NextConfig {
  if (!BUILD_PHASES.has(phase)) {
    return withNextIntl(nextConfig)
  }
  const environment = parseEnvironment(process.env)
  return withNextIntl({ ...nextConfig, env: { SITE_INDEXABLE: String(environment.isIndexable) } })
}
