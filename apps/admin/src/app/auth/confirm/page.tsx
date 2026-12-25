import { Notice } from '@rahmath/ui-web'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { AuthShell } from '../../../components/AuthShell.tsx'
import { firstParam, type SearchParams } from '../../../forms/params.ts'
import { ConfirmForm } from './ConfirmForm.tsx'
import { invitationToken } from './token.ts'

type Props = {
  readonly searchParams: Promise<SearchParams>
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.confirm')
  return { title: t('title') }
}

/** The page an invitation email links to. Opening it changes nothing; the button does. */
export default async function ConfirmPage({ searchParams }: Props) {
  const [params, t] = await Promise.all([searchParams, getTranslations('admin.confirm')])
  const tokenHash = invitationToken(firstParam(params.token_hash), firstParam(params.type))
  return (
    <AuthShell title={t('title')} intro={tokenHash ? t('intro') : undefined}>
      {tokenHash ? (
        <ConfirmForm tokenHash={tokenHash} />
      ) : (
        <Notice title={t('title')}>{t('missing')}</Notice>
      )}
    </AuthShell>
  )
}
