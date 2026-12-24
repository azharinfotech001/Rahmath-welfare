import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { PageIntro } from '../../../components/PageIntro.tsx'
import { resolveLocale, type LocaleParams } from '../../../i18n/locale.ts'
import { pageMetadata } from '../../../i18n/pageMetadata.ts'

const QUESTIONS = [1, 2, 3, 4, 5] as const

export function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  return pageMetadata(params, 'faq')
}

export default async function FaqPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
  const t = await getTranslations({ locale, namespace: 'pages.faq' })
  return (
    <>
      <PageIntro title={t('title')} lead={t('lead')} />
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="measure space-y-8">
          {QUESTIONS.map((number) => (
            <section key={number} aria-labelledby={`q${number}`}>
              <h2 id={`q${number}`} className="text-lg">
                {t(`q${number}`)}
              </h2>
              <p className="mt-2">{t(`a${number}`)}</p>
            </section>
          ))}
        </div>
      </div>
    </>
  )
}
