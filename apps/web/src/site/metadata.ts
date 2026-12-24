import { DEFAULT_LOCALE, LOCALES, LOCALE_META, type Locale } from '@rahmath/shared/i18n'
import type { Metadata } from 'next'
import { routePath, type RouteKey } from './routes.ts'

export interface Alternates {
  readonly canonical: string
  /** hreflang (en-IN, ur-IN, te-IN, x-default) to URL. */
  readonly languages: Readonly<Record<string, string>>
}

const asIs = (path: string): string => path

/** hreflang alternates for a route; x-default points to the English page. */
export function languageAlternates(
  key: RouteKey,
  toUrl: (path: string) => string = asIs,
): Readonly<Record<string, string>> {
  return Object.fromEntries([
    ...LOCALES.map((locale) => [LOCALE_META[locale].htmlLang, toUrl(routePath(locale, key))]),
    ['x-default', toUrl(routePath(DEFAULT_LOCALE, key))],
  ])
}

/** Canonical and hreflang URLs for page metadata, relative to metadataBase. */
export function alternatesFor(locale: Locale, key: RouteKey): Alternates {
  return { canonical: routePath(locale, key), languages: languageAlternates(key) }
}

export interface PageMetadataInput {
  readonly locale: Locale
  readonly key: RouteKey
  /** The translated page title and description (pages.<key>.title / .description). */
  readonly title: string
  readonly description: string
  readonly siteName: string
  readonly isIndexable: boolean
}

/** The card served by app/opengraph-image.tsx. */
const OPEN_GRAPH_IMAGE = { url: '/opengraph-image', width: 1200, height: 630 } as const

/** Open Graph wants underscores: en_IN rather than en-IN. */
const openGraphLocale = (locale: Locale): string => LOCALE_META[locale].htmlLang.replace('-', '_')

/** The full document title: "Society: Page" on the home page, "Page | Society" elsewhere. */
export function documentTitle(key: RouteKey | 'notFound', title: string, siteName: string): string {
  return key === 'home' ? `${siteName}: ${title}` : `${title} | ${siteName}`
}

/** Metadata for one page; the layout adds metadataBase. */
export function buildPageMetadata(input: PageMetadataInput): Metadata {
  const { locale, key, title, description, siteName, isIndexable } = input
  return {
    title: documentTitle(key, title, siteName),
    description,
    alternates: alternatesFor(locale, key),
    openGraph: {
      type: 'website',
      siteName,
      title,
      description,
      url: routePath(locale, key),
      locale: openGraphLocale(locale),
      alternateLocale: LOCALES.filter((other) => other !== locale).map(openGraphLocale),
      // Page metadata replaces the inherited openGraph object, so the shared card is named here.
      images: [{ ...OPEN_GRAPH_IMAGE, alt: siteName }],
    },
    ...(isIndexable ? {} : { robots: { index: false, follow: false } }),
  }
}
