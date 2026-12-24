import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Notice } from '@rahmath/ui-web'
import { PageIntro } from '../../../components/PageIntro.tsx'
import { resolveLocale, type LocaleParams } from '../../../i18n/locale.ts'
import { pageMetadata } from '../../../i18n/pageMetadata.ts'

export function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  return pageMetadata(params, 'privacy')
}

export default async function PrivacyPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
  const t = await getTranslations({ locale, namespace: 'pages.privacy' })
  const status = await getTranslations({ locale, namespace: 'status' })
  return (
    <>
      <PageIntro title={t('title')} lead={t('description')} />
      <div className="mx-auto max-w-6xl px-4 py-10">
        <Notice title={status('legalDraftTitle')}>
          <p>{status('legalDraftBody')}</p>
        </Notice>
      </div>
    </>
  )
}
