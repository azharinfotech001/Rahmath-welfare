import { LOCALES, LOCALE_META, type Locale } from '@rahmath/shared/i18n'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { ROUTE_KEYS, routePath, type RouteKey } from '../src/site/routes.ts'

interface Catalog {
  readonly site: { readonly name: string }
  readonly pages: Readonly<Record<RouteKey, { readonly title: string }>>
}

const CATALOGS = new URL('../../../packages/shared/src/i18n/messages/', import.meta.url)

function readCatalog(locale: Locale): Catalog {
  const text = readFileSync(fileURLToPath(new URL(`${locale}.json`, CATALOGS)), 'utf8')
  const catalog = JSON.parse(text) as Catalog
  if (typeof catalog.site?.name !== 'string') {
    throw new Error(`${locale}.json has no site.name`)
  }
  return catalog
}

export interface PageCase {
  readonly locale: Locale
  readonly key: RouteKey
  readonly path: string
  readonly htmlLang: string
  readonly dir: 'ltr' | 'rtl'
  /** The full document title: "Page | Site", or "Site: Page" on the home page. */
  readonly title: string
}

/** Every public route in every language: 14 × 3 pages. */
export const PAGE_CASES: readonly PageCase[] = LOCALES.flatMap((locale) => {
  const catalog = readCatalog(locale)
  return ROUTE_KEYS.map((key) => {
    const pageTitle = catalog.pages[key].title
    return {
      locale,
      key,
      path: routePath(locale, key),
      htmlLang: LOCALE_META[locale].htmlLang,
      dir: LOCALE_META[locale].dir,
      title:
        key === 'home'
          ? `${catalog.site.name}: ${pageTitle}`
          : `${pageTitle} | ${catalog.site.name}`,
    }
  })
})
