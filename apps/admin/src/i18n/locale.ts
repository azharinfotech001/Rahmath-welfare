import { DEFAULT_LOCALE, LOCALES, type Locale } from '@rahmath/shared/i18n'

/**
 * Staff choose the admin app's language with a switcher; the choice is kept in this cookie
 * (a preference the person set, needed for the app to work as they asked). The admin app has
 * no locale in its URLs: nothing in it is shared or indexed.
 */
export const LOCALE_COOKIE = 'rahmath_admin_locale'

const ONE_YEAR_SECONDS = 31_536_000

export function resolveLocale(value: string | undefined): Locale {
  return LOCALES.find((locale) => locale === value) ?? DEFAULT_LOCALE
}

export function localeCookieOptions(isHttps: boolean) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: ONE_YEAR_SECONDS,
  } as const
}
