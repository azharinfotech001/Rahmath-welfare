import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PageIntro } from '../../../components/PageIntro.tsx'
import { Pending } from '../../../components/Pending.tsx'
import { Section } from '../../../components/Section.tsx'
import { resolveLocale, type LocaleParams } from '../../../i18n/locale.ts'
import { pageMetadata } from '../../../i18n/pageMetadata.ts'

const PRINCIPLES = ['Transparent', 'Trustworthy', 'Community', 'Accessible'] as const

export function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  return pageMetadata(params, 'mission')
}

export default async function MissionPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
  const t = await getTranslations({ locale, namespace: 'pages.mission' })
  return (
    <>
      <PageIntro title={t('title')} lead={t('lead')} />
      <Section id="statement" title={t('statementTitle')} tone="white">
        <Pending fact="mission" field={t('statementTitle')} />
      </Section>
      <Section id="principles" title={t('principlesTitle')}>
        <ul className="space-y-4">
          {PRINCIPLES.map((principle) => (
            <li key={principle}>
              <h3>{t(`principle${principle}Title`)}</h3>
              <p className="mt-1">{t(`principle${principle}Body`)}</p>
            </li>
          ))}
        </ul>
      </Section>
    </>
  )
}
