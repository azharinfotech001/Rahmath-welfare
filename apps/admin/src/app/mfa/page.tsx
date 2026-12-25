import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { safeNextPath } from '../../auth/access.ts'
import { AuthShell } from '../../components/AuthShell.tsx'
import { SignOutButton } from '../../components/SignOutButton.tsx'
import { firstParam, type SearchParams } from '../../forms/params.ts'
import { createClient } from '../../supabase/server.ts'
import { ChallengeForm } from './ChallengeForm.tsx'
import { Enrolment } from './Enrolment.tsx'

type Props = {
  readonly searchParams: Promise<SearchParams>
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.mfa')
  return { title: t('title') }
}

/** Step two of two. The proxy lets only a password-only (aal1) session reach this page. */
export default async function MfaPage({ searchParams }: Props) {
  const supabase = await createClient()
  const [params, t, listed] = await Promise.all([
    searchParams,
    getTranslations('admin.mfa'),
    supabase.auth.mfa.listFactors(),
  ])
  if (listed.error) {
    throw new Error('Could not list authenticator factors', { cause: listed.error })
  }
  const next = safeNextPath(firstParam(params.next))
  const isEnrolled = listed.data.totp.length > 0
  return (
    <AuthShell title={t('title')} intro={isEnrolled ? t('challengeIntro') : t('enrolIntro')}>
      {isEnrolled ? <ChallengeForm next={next} /> : <Enrolment next={next} />}
      <p className="muted">{t('lostDevice')}</p>
      <SignOutButton />
    </AuthShell>
  )
}
