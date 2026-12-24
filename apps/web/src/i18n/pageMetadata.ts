import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { getEnvironment } from '../env.ts'
import { buildPageMetadata } from '../site/metadata.ts'
import type { RouteKey } from '../site/routes.ts'
import { resolveLocale } from './locale.ts'

/** generateMetadata for a route: translated title and description, alternates, robots. */
export async function pageMetadata(
  params: Promise<{ locale: string }>,
  key: RouteKey,
): Promise<Metadata> {
  const locale = await resolveLocale(params)
  const t = await getTranslations({ locale })
  return buildPageMetadata({
    locale,
    key,
    title: t(`pages.${key}.title`),
    description: t(`pages.${key}.description`),
    siteName: t('site.name'),
    isIndexable: getEnvironment().isIndexable,
  })
}
