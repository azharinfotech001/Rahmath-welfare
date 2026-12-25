import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { Notice } from '@rahmath/ui-web'
import { PageIntro } from '../../../components/PageIntro.tsx'
import { Section } from '../../../components/Section.tsx'
import { Link } from '../../../i18n/navigation.ts'
import { resolveLocale, type LocaleParams } from '../../../i18n/locale.ts'
import { pageMetadata } from '../../../i18n/pageMetadata.ts'
import { findMember } from '../../../portal/data.ts'
import { getPortalEnvironment } from '../../../portal/env.ts'
import { PORTAL_ROUTES } from '../../../portal/paths.ts'
import { ROUTES } from '../../../site/routes.ts'

export function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  return pageMetadata(params, 'register')
}

const STEPS = ['step1', 'step2', 'step3', 'step4'] as const

export default async function RegisterPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
  const t = await getTranslations({ locale, namespace: 'pages.register' })
  if (!getPortalEnvironment().enabled) {
    const status = await getTranslations({ locale, namespace: 'status' })
    return (
      <>
        <PageIntro title={t('title')} lead={t('lead')} />
        <div className="mx-auto max-w-6xl px-4 py-10">
          <Notice title={status('notOpenTitle')}>
            <p>{status('registrationNotOpen')}</p>
          </Notice>
        </div>
      </>
    )
  }
  const r = await getTranslations({ locale, namespace: 'portal.register' })
  const isSignedIn = (await findMember()) !== null
  return (
    <>
      <PageIntro title={t('title')} lead={t('lead')}>
        <p className="mt-8">
          <Link
            href={isSignedIn ? PORTAL_ROUTES.home : ROUTES.login}
            className="btn btn-primary w-full sm:w-auto"
          >
            {isSignedIn ? r('continue') : r('start')}
          </Link>
        </p>
      </PageIntro>
      <Section id="steps" title={r('stepsTitle')} tone="white">
        <ol className="list-decimal space-y-2 ps-6">
          {STEPS.map((step) => (
            <li key={step}>{r(step)}</li>
          ))}
        </ol>
      </Section>
      <Section id="eligibility" title={r('eligibilityTitle')}>
        <ul className="list-disc space-y-2 ps-6">
          <li>{r('eligibilityAge')}</li>
          <li>{r('eligibilityPlace')}</li>
        </ul>
        <Notice title={r('aadhaarTitle')}>
          <p>{r('aadhaarBody')}</p>
        </Notice>
      </Section>
    </>
  )
}
