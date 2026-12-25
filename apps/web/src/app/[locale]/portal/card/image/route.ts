import { formatDate } from '@rahmath/shared/dates'
import { LOCALE_META, isLocale } from '@rahmath/shared/i18n'
import { getTranslations } from 'next-intl/server'
import { buildCardSvg } from '../../../../../portal/card.ts'
import { getPortalEnvironment } from '../../../../../portal/env.ts'
import { logServerError } from '../../../../../portal/log.ts'
import { verifyPath } from '../../../../../portal/paths.ts'
import { createClient } from '../../../../../portal/supabase.ts'

interface Context {
  readonly params: Promise<{ locale: string }>
}

const NOT_FOUND = () =>
  new Response(null, { status: 404, headers: { 'Cache-Control': 'private, no-store' } })

/**
 * The signed-in member's card as SVG (ADR-0009), only while their membership is active. It is
 * built here from their own row (my_membership_card, RLS), so nobody can fetch another card.
 * The response cannot run anything: no scripts in it, nosniff, and a sandboxing CSP.
 */
export async function GET(request: Request, { params }: Context): Promise<Response> {
  const { locale } = await params
  const portal = getPortalEnvironment()
  if (!portal.enabled || !isLocale(locale)) {
    return NOT_FOUND()
  }
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('my_membership_card')
  if (error) {
    logServerError('membership card', error)
    return new Response(null, { status: 500, headers: { 'Cache-Control': 'private, no-store' } })
  }
  const card = data[0]
  if (!card || card.membership_status !== 'active') {
    return NOT_FOUND()
  }
  const t = await getTranslations({ locale, namespace: 'portal.card.text' })
  const svg = buildCardSvg({
    fullName: card.full_name,
    memberNo: card.member_no,
    startedOn: formatDate(card.started_on, locale, 'long'),
    verifyUrl: `${portal.siteUrl}${verifyPath(locale, card.card_token)}`,
    direction: LOCALE_META[locale].dir,
    text: {
      society: t('society'),
      title: t('title'),
      name: t('name'),
      memberNo: t('memberNo'),
      since: t('since'),
      scan: t('scan'),
    },
  })
  const isDownload = new URL(request.url).searchParams.get('download') === '1'
  return new Response(svg, {
    headers: {
      'Content-Type': 'image/svg+xml; charset=utf-8',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      'Content-Disposition': isDownload
        ? `attachment; filename="membership-card-${card.member_no}.svg"`
        : 'inline',
    },
  })
}
