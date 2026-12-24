import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Notice } from '@rahmath/ui-web'
import { PageIntro } from '../../../components/PageIntro.tsx'
import { Section } from '../../../components/Section.tsx'
import { resolveLocale, type LocaleParams } from '../../../i18n/locale.ts'
import { pageMetadata } from '../../../i18n/pageMetadata.ts'

export function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  return pageMetadata(params, 'bilaSudiQarz')
}

export default async function BilaSudiQarzPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
  const t = await getTranslations({ locale, namespace: 'pages.bilaSudiQarz' })
  const status = await getTranslations({ locale, namespace: 'status' })
  return (
    <>
      <PageIntro title={t('title')} lead={t('lead')} />
      <Section id="terms" title={t('termsTitle')} tone="white">
        <ul className="list-disc space-y-2 ps-6">
          <li>{t('termsNoInterest')}</li>
          <li>{t('termsFees')}</li>
          <li>{t('termsPeople')}</li>
          <li>{t('termsSeparation')}</li>
        </ul>
      </Section>
      <Section id="apply" title={t('applyTitle')}>
        <Notice title={status('notOpenTitle')}>
          <p>{status('qarzNotOpen')}</p>
        </Notice>
      </Section>
    </>
  )
}
