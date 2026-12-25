import { LOCALES } from '@rahmath/shared/i18n'
import type { MetadataRoute } from 'next'
import { languageAlternates } from './metadata.ts'
import { ROUTE_KEYS, routePath } from './routes.ts'

/** Every route in every language, each with its hreflang alternates. No invented dates. */
export function buildSitemap(siteUrl: string): MetadataRoute.Sitemap {
  const absolute = (path: string): string => `${siteUrl}${path}`
  return ROUTE_KEYS.flatMap((key) =>
    LOCALES.map((locale) => ({
      url: absolute(routePath(locale, key)),
      alternates: { languages: languageAlternates(key, absolute) },
    })),
  )
}

/** Crawling stays blocked until SITE_INDEXABLE is set on the confirmed production site. */
export function buildRobots(siteUrl: string, isIndexable: boolean): MetadataRoute.Robots {
  return isIndexable
    ? {
        // Member pages are private and never indexed (they also send noindex); keep crawlers out.
        rules: { userAgent: '*', allow: '/', disallow: ['/*/portal', '/*/verify/'] },
        sitemap: `${siteUrl}/sitemap.xml`,
      }
    : { rules: { userAgent: '*', disallow: '/' } }
}
