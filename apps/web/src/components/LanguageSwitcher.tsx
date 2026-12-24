'use client'

import { LOCALES, LOCALE_META } from '@rahmath/shared/i18n'
import { useLocale, useTranslations } from 'next-intl'
import { Link, usePathname } from '../i18n/navigation.ts'

/** Links to this page in each language, labelled in that language's own script. */
export function LanguageSwitcher() {
  const t = useTranslations('i18n')
  const pathname = usePathname()
  const current = useLocale()

  return (
    <nav aria-label={t('languageSwitcherLabel')}>
      <ul className="flex flex-wrap gap-x-3">
        {LOCALES.map((locale) => {
          const meta = LOCALE_META[locale]
          return (
            <li key={locale}>
              <Link
                href={pathname}
                locale={locale}
                lang={meta.htmlLang}
                hrefLang={meta.htmlLang}
                aria-current={locale === current ? 'true' : undefined}
                className={`inline-flex min-h-11 items-center ${locale === current ? 'font-bold no-underline' : ''}`}
              >
                {meta.nativeName}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
