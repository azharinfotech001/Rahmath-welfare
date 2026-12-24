import { getTranslations } from 'next-intl/server'
import { Link } from '../i18n/navigation.ts'
import { LanguageSwitcher } from './LanguageSwitcher.tsx'
import { PrimaryNav } from './PrimaryNav.tsx'

/** Wordmark, language links and main navigation. The logo awaits the society (O6). */
export async function SiteHeader() {
  const t = await getTranslations()
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto max-w-6xl px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Link href="/" className="font-heading text-lg font-bold text-navy no-underline">
            {t('site.name')}
          </Link>
          <LanguageSwitcher />
        </div>
        <div className="mt-2">
          <PrimaryNav />
        </div>
      </div>
    </header>
  )
}
