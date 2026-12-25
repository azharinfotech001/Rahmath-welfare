import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import { Notice } from '@rahmath/ui-web'
import { PageIntro } from '../../../components/PageIntro.tsx'
import { resolveLocale, type LocaleParams } from '../../../i18n/locale.ts'
import { pageMetadata } from '../../../i18n/pageMetadata.ts'
import { findMember } from '../../../portal/data.ts'
import { getPortalEnvironment } from '../../../portal/env.ts'
import { portalPath } from '../../../portal/paths.ts'
import { LoginForm } from './LoginForm.tsx'

export function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  return pageMetadata(params, 'login')
}

export default async function LoginPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
  const t = await getTranslations({ locale, namespace: 'pages.login' })
  if (!getPortalEnvironment().enabled) {
    const status = await getTranslations({ locale, namespace: 'status' })
    return (
      <>
        <PageIntro title={t('title')} lead={t('lead')} />
        <div className="mx-auto max-w-6xl px-4 py-10">
          <Notice title={status('notOpenTitle')}>
            <p>{status('loginNotOpen')}</p>
          </Notice>
        </div>
      </>
    )
  }
  if (await findMember()) {
    redirect(portalPath(locale, 'home'))
  }
  const login = await getTranslations({ locale, namespace: 'portal.login' })
  const form = await getTranslations({ locale, namespace: 'portal.form' })
  return (
    <>
      <PageIntro title={t('title')} lead={t('lead')} />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10">
        <LoginForm
          locale={locale}
          labels={{
            mobileLabel: login('mobileLabel'),
            mobileHint: login('mobileHint'),
            sendCode: login('sendCode'),
            codeLabel: login('codeLabel'),
            verify: login('verify'),
            changeNumber: login('changeNumber'),
            neverShare: login('neverShare'),
            working: form('working'),
          }}
        />
        <p className="measure text-slate">{login('newHere')}</p>
      </div>
    </>
  )
}
