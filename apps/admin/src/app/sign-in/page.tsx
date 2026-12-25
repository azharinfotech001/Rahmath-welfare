import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { safeNextPath } from '../../auth/access.ts'
import { AuthShell } from '../../components/AuthShell.tsx'
import { firstParam, type SearchParams } from '../../forms/params.ts'
import { SignInForm } from './SignInForm.tsx'

type Props = {
  readonly searchParams: Promise<SearchParams>
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.signIn')
  return { title: t('title') }
}

export default async function SignInPage({ searchParams }: Props) {
  const [params, t] = await Promise.all([searchParams, getTranslations('admin.signIn')])
  return (
    <AuthShell title={t('title')} intro={t('intro')}>
      <SignInForm next={safeNextPath(firstParam(params.next))} />
    </AuthShell>
  )
}
