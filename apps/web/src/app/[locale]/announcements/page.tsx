import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PageIntro } from '../../../components/PageIntro.tsx'
import { resolveLocale, type LocaleParams } from '../../../i18n/locale.ts'
import { pageMetadata } from '../../../i18n/pageMetadata.ts'

export function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  return pageMetadata(params, 'announcements')
}

export default async function AnnouncementsPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
  const t = await getTranslations({ locale, namespace: 'pages.announcements' })
  return (
    <>
      <PageIntro title={t('title')} lead={t('lead')} />
      <div className="mx-auto max-w-6xl px-4 py-10">
        <p>{t('empty')}</p>
      </div>
    </>
  )
}
