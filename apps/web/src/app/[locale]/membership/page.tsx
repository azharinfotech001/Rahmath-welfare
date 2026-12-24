import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Notice } from '@rahmath/ui-web'
import { PageIntro } from '../../../components/PageIntro.tsx'
import { Section } from '../../../components/Section.tsx'
import { resolveLocale, type LocaleParams } from '../../../i18n/locale.ts'
import { pageMetadata } from '../../../i18n/pageMetadata.ts'

export function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  return pageMetadata(params, 'membership')
}

export default async function MembershipPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
  const t = await getTranslations({ locale, namespace: 'pages.membership' })
  const status = await getTranslations({ locale, namespace: 'status' })
  return (
    <>
      <PageIntro title={t('title')} lead={t('lead')} />
      <Section id="eligibility" title={t('eligibilityTitle')} tone="white">
        <p>{t('eligibilityBody')}</p>
      </Section>
      <Section id="steps" title={t('stepsTitle')}>
        <ol className="list-decimal space-y-2 ps-6">
          <li>{t('stepApply')}</li>
          <li>{t('stepReview')}</li>
          <li>{t('stepApproved')}</li>
        </ol>
        <Notice title={status('notOpenTitle')}>
          <p>{status('registrationNotOpen')}</p>
        </Notice>
      </Section>
    </>
  )
}
