import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Notice } from '@rahmath/ui-web'
import { FactList } from '../../../components/FactList.tsx'
import { PageIntro } from '../../../components/PageIntro.tsx'
import { Section } from '../../../components/Section.tsx'
import { resolveLocale, type LocaleParams } from '../../../i18n/locale.ts'
import { pageMetadata } from '../../../i18n/pageMetadata.ts'

export function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  return pageMetadata(params, 'donations')
}

export default async function DonationsPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
  const t = await getTranslations({ locale, namespace: 'pages.donations' })
  const status = await getTranslations({ locale, namespace: 'status' })
  return (
    <>
      <PageIntro title={t('title')} lead={t('lead')} />
      <Section id="details" title={t('detailsTitle')} tone="white">
        <Notice title={status('notOpenTitle')}>
          <p>{status('donationsNotOpen')}</p>
        </Notice>
        <FactList names={['bankDetails', 'taxExemption']} />
      </Section>
    </>
  )
}
