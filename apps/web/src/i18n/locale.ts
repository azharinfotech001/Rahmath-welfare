import { isLocale, type Locale } from '@rahmath/shared/i18n'
import { notFound } from 'next/navigation'

/** Reads the [locale] segment, answering 404 for anything that is not a supported locale. */
export async function resolveLocale(params: Promise<{ locale: string }>): Promise<Locale> {
  const { locale } = await params
  if (!isLocale(locale)) {
    notFound()
  }
  return locale
}

/** Props of a page or layout under app/[locale]. */
export type LocaleParams = {
  params: Promise<{ locale: string }>
}
