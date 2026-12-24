import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { FactList } from '../../../components/FactList.tsx'
import { PageIntro } from '../../../components/PageIntro.tsx'
import { resolveLocale, type LocaleParams } from '../../../i18n/locale.ts'
import { pageMetadata } from '../../../i18n/pageMetadata.ts'

export function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  return pageMetadata(params, 'contact')
}

export default async function ContactPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
  const t = await getTranslations({ locale, namespace: 'pages.contact' })
  return (
    <>
      <PageIntro title={t('title')} lead={t('lead')} />
      <div className="mx-auto max-w-6xl px-4 py-10">
        <FactList names={['officeAddress', 'officeHours', 'phone', 'whatsapp', 'email']} />
      </div>
    </>
  )
}
