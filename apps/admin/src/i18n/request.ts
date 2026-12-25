import { INDIA_TIME_ZONE } from '@rahmath/shared/dates'
import { getRequestConfig } from 'next-intl/server'
import { cookies } from 'next/headers'
import { LOCALE_COOKIE, resolveLocale } from './locale.ts'
import { MESSAGES } from './messages.ts'

/** The language comes from the staff member's own choice (src/i18n/locale.ts); English otherwise. */
export default getRequestConfig(async () => {
  const store = await cookies()
  const locale = resolveLocale(store.get(LOCALE_COOKIE)?.value)
  return { locale, messages: MESSAGES[locale], timeZone: INDIA_TIME_ZONE }
})
