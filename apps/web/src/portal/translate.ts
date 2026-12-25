import 'server-only'
import type { Locale } from '@rahmath/shared/i18n'
import { getTranslations } from 'next-intl/server'
import type { Translate } from './forms.ts'

/** Translates message keys chosen at run time (database refusals, validation errors). */
export async function translator(locale: Locale): Promise<Translate> {
  const t = await getTranslations({ locale })
  return (key, values) => t(key as never, values as never)
}
