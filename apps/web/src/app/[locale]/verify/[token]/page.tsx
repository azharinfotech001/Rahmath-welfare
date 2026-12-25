import { createHash } from 'node:crypto'
import { isLocale } from '@rahmath/shared/i18n'
import { Notice } from '@rahmath/ui-web'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { PageIntro } from '../../../../components/PageIntro.tsx'
import { logServerError } from '../../../../portal/log.ts'
import { verifyTokenOf } from '../../../../portal/paths.ts'
import { createServiceClient } from '../../../../portal/service.ts'
import { requirePortal } from '../../../../portal/supabase.ts'

interface Props {
  readonly params: Promise<{ locale: string; token: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) {
    notFound()
  }
  const t = await getTranslations({ locale, namespace: 'pages.verify' })
  return {
    title: t('title'),
    description: t('description'),
    robots: { index: false, follow: false },
  }
}

/**
 * Who is checking, for the rate limit: a hash of the first forwarded address, so no IP address
 * is stored. The hosting platform sets x-forwarded-for; behind anything else it can be forged,
 * which only spreads one person's checks over more buckets (docs/security/threat-model.md).
 */
async function clientKey(): Promise<string> {
  const forwarded = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim()
  return createHash('sha256')
    .update(forwarded || 'unknown')
    .digest('hex')
}

type Outcome =
  | {
      readonly kind: 'found'
      readonly memberNo: string
      readonly firstName: string
      readonly isActive: boolean
    }
  | { readonly kind: 'not_found' | 'rate_limited' | 'unavailable' }

async function check(token: string): Promise<Outcome> {
  const { data, error } = await createServiceClient().rpc('verify_member_card', {
    card_token: token,
    client_key: await clientKey(),
  })
  const row = data?.[0]
  if (error || !row) {
    logServerError('verify card', error)
    return { kind: 'unavailable' }
  }
  if (row.outcome === 'found' && row.member_no && row.first_name) {
    return {
      kind: 'found',
      memberNo: row.member_no,
      firstName: row.first_name,
      isActive: row.is_active === true,
    }
  }
  return { kind: row.outcome === 'rate_limited' ? 'rate_limited' : 'not_found' }
}

/** The page a card's QR code opens. It shows only what S14 allows: ID, first name, status. */
export default async function VerifyPage({ params }: Props) {
  requirePortal()
  const { locale, token } = await params
  const cardToken = verifyTokenOf(token)
  if (!isLocale(locale) || !cardToken) {
    notFound()
  }
  const t = await getTranslations({ locale, namespace: 'portal.verify' })
  const outcome = await check(cardToken)
  return (
    <>
      <PageIntro title={t('title')} lead={t('lead')} />
      <div className="mx-auto max-w-6xl px-4 py-10">
        {outcome.kind === 'found' ? (
          <div className="grid max-w-xl gap-4">
            <p className={outcome.isActive ? 'feedback' : 'feedback feedback-error'}>
              {outcome.isActive ? t('active') : t('notActive')}
            </p>
            <dl className="grid gap-2 sm:grid-cols-[auto_1fr] sm:gap-x-6">
              <dt className="font-semibold">{t('memberNoLabel')}</dt>
              <dd dir="ltr" className="font-mono">
                {outcome.memberNo}
              </dd>
              <dt className="font-semibold">{t('firstNameLabel')}</dt>
              <dd>{outcome.firstName}</dd>
            </dl>
          </div>
        ) : (
          <Notice title={t('title')}>
            <p>
              {t(
                outcome.kind === 'not_found'
                  ? 'notFound'
                  : outcome.kind === 'rate_limited'
                    ? 'rateLimited'
                    : 'unavailable',
              )}
            </p>
          </Notice>
        )}
      </div>
    </>
  )
}
