'use server'

import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { getEnvironment } from '../../env.ts'
import { LOCALE_COOKIE, localeCookieOptions, resolveLocale } from '../../i18n/locale.ts'

/** Keeps the staff member's language choice; an unknown value falls back to English. */
export async function setLocale(formData: FormData): Promise<void> {
  const value = formData.get('locale')
  const locale = resolveLocale(typeof value === 'string' ? value : undefined)
  const store = await cookies()
  store.set(LOCALE_COOKIE, locale, localeCookieOptions(getEnvironment().isHttps))
  revalidatePath('/', 'layout')
}
