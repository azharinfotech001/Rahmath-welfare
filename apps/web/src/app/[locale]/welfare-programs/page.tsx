import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PageIntro } from '../../../components/PageIntro.tsx'
import { Pending } from '../../../components/Pending.tsx'
import { resolveLocale, type LocaleParams } from '../../../i18n/locale.ts'
import { pageMetadata } from '../../../i18n/pageMetadata.ts'

export function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  return pageMetadata(params, 'welfarePrograms')
}

export default async function WelfareProgramsPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
  const t = await getTranslations({ locale, namespace: 'pages.welfarePrograms' })
  return (
    <>
      <PageIntro title={t('title')} lead={t('lead')} />
      <div className="mx-auto max-w-6xl px-4 py-10">
        <Pending fact="welfarePrograms" field={t('title')} />
      </div>
    </>
  )
}
