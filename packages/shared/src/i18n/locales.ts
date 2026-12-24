export const LOCALES = ['en', 'ur', 'te'] as const

export type Locale = (typeof LOCALES)[number]
export type Direction = 'ltr' | 'rtl'

/** `source` is the original text; `draft` awaits review by society-appointed translators. */
export type TranslationStatus = 'source' | 'draft' | 'reviewed'

export interface LocaleMeta {
  readonly htmlLang: string
  readonly dir: Direction
  readonly nativeName: string
  readonly englishName: string
  readonly translationStatus: TranslationStatus
}

export const DEFAULT_LOCALE: Locale = 'en'

export const LOCALE_META: Readonly<Record<Locale, LocaleMeta>> = {
  en: {
    htmlLang: 'en-IN',
    dir: 'ltr',
    nativeName: 'English',
    englishName: 'English',
    translationStatus: 'source',
  },
  ur: {
    htmlLang: 'ur-IN',
    dir: 'rtl',
    nativeName: 'اردو',
    englishName: 'Urdu',
    translationStatus: 'draft',
  },
  te: {
    htmlLang: 'te-IN',
    dir: 'ltr',
    nativeName: 'తెలుగు',
    englishName: 'Telugu',
    translationStatus: 'draft',
  },
}

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value)
}

export function getDirection(locale: Locale): Direction {
  return LOCALE_META[locale].dir
}
