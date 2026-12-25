import { LOCALE_META, LOCALES } from '@rahmath/shared/i18n'
import { getLocale, getTranslations } from 'next-intl/server'
import { setLocale } from '../app/actions/locale.ts'

/** A plain form, so it works before any script has loaded. */
export async function LanguageSwitcher() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations('admin.shell')])
  return (
    <form action={setLocale} className="language-switcher">
      <label htmlFor="admin-locale">{t('language')}</label>
      <select
        key={locale}
        id="admin-locale"
        name="locale"
        defaultValue={locale}
        className="control control-inline"
      >
        {LOCALES.map((code) => (
          <option key={code} value={code} lang={LOCALE_META[code].htmlLang}>
            {LOCALE_META[code].nativeName}
          </option>
        ))}
      </select>
      <button type="submit" className="btn btn-secondary">
        {t('changeLanguage')}
      </button>
    </form>
  )
}
