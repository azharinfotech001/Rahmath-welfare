import { DEFAULT_LOCALE, LOCALES } from '@rahmath/shared/i18n'
import { defineRouting } from 'next-intl/routing'

/** Locale-prefixed routes (/en, /ur, /te), ADR-0007. */
export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: 'always',
  // No language cookie: the URL alone says the language, so nothing is stored on the device.
  localeCookie: false,
  // hreflang is emitted in page metadata from the configured site URL (src/site/metadata.ts).
  alternateLinks: false,
})
