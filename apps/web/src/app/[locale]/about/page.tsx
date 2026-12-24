import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { FactList } from '../../../components/FactList.tsx'
import { PageIntro } from '../../../components/PageIntro.tsx'
import { Pending } from '../../../components/Pending.tsx'
import { Section } from '../../../components/Section.tsx'
import { resolveLocale, type LocaleParams } from '../../../i18n/locale.ts'
import { pageMetadata } from '../../../i18n/pageMetadata.ts'

export function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  return pageMetadata(params, 'about')
}

export default async function AboutPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
  const t = await getTranslations({ locale, namespace: 'pages.about' })
  return (
    <>
      <PageIntro title={t('title')} lead={t('lead')} />
      <Section id="registration" title={t('registrationTitle')} tone="white">
        <p>{t('registrationBody')}</p>
        <FactList
          names={[
            'registeredName',
            'registrationNumber',
            'registrationDate',
            'registrationAct',
            'taxExemption',
          ]}
        />
      </Section>
      <Section id="history" title={t('historyTitle')}>
        <p>{t('historyBody')}</p>
        <Pending fact="history" field={t('historyTitle')} />
      </Section>
      <Section id="committee" title={t('committeeTitle')} tone="white">
        <p>{t('committeeBody')}</p>
        <FactList names={['committee']} />
      </Section>
    </>
  )
}
