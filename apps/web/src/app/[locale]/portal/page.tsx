import { Notice } from '@rahmath/ui-web'
import { getFormatter, getTranslations } from 'next-intl/server'
import { PageIntro } from '../../../components/PageIntro.tsx'
import { Section } from '../../../components/Section.tsx'
import { Link } from '../../../i18n/navigation.ts'
import { resolveLocale } from '../../../i18n/locale.ts'
import {
  EDITABLE_STATUSES,
  loadApplication,
  loadEvents,
  loadMembership,
  requireMember,
} from '../../../portal/data.ts'
import { PORTAL_ROUTES } from '../../../portal/paths.ts'
import { Announcement } from '../../../portal/components/Announcement.tsx'

interface Props {
  readonly params: Promise<{ locale: string }>
  readonly searchParams: Promise<{ sent?: string }>
}

const EVENTS = [
  'submitted',
  'review_started',
  'info_requested',
  'approved',
  'rejected',
  'suspended',
  'reinstated',
] as const
type EventName = (typeof EVENTS)[number]
const isEventName = (value: string): value is EventName =>
  (EVENTS as readonly string[]).includes(value)

export default async function PortalHomePage({ params, searchParams }: Props) {
  const locale = await resolveLocale(params)
  const member = await requireMember(locale)
  const [application, membership, events, { sent }] = await Promise.all([
    loadApplication(member),
    loadMembership(member),
    loadEvents(member),
    searchParams,
  ])
  const t = await getTranslations({ locale, namespace: 'portal.home' })
  const format = await getFormatter({ locale })
  const date = (value: string) => format.dateTime(new Date(value), { dateStyle: 'medium' })
  const reason =
    application?.status === 'info_required' || application?.status === 'rejected'
      ? application.decision_reason
      : null

  return (
    <>
      <PageIntro title={t('title')} lead={t('lead')} />
      {sent === '1' && application?.reference && (
        <div className="mx-auto max-w-6xl px-4 pt-6">
          <Announcement message={t('sent', { reference: application.reference })} />
        </div>
      )}
      {membership && (
        <Section id="membership" title={t('membershipLabel')} tone="white">
          <dl className="grid gap-2 sm:grid-cols-[auto_1fr] sm:gap-x-6">
            <dt className="font-semibold">{t('memberNoLabel')}</dt>
            <dd className="font-mono">
              <bdi dir="ltr">{membership.memberNo}</bdi>
            </dd>
            <dt className="font-semibold">{t('membershipLabel')}</dt>
            <dd>{t(`membership.${membership.status}`)}</dd>
          </dl>
          {membership.status !== 'active' && membership.statusReason && (
            <Notice title={t('reasonLabel')}>
              <p>{membership.statusReason}</p>
            </Notice>
          )}
          {membership.status === 'active' && (
            <p>
              <Link href={PORTAL_ROUTES.card} className="btn btn-primary">
                {t('viewCard')}
              </Link>
            </p>
          )}
        </Section>
      )}
      <Section id="application" title={t('statusLabel')}>
        {application ? (
          <>
            <dl className="grid gap-2 sm:grid-cols-[auto_1fr] sm:gap-x-6">
              <dt className="font-semibold">{t('statusLabel')}</dt>
              <dd>{t(`status.${application.status}`)}</dd>
              {application.reference && (
                <>
                  <dt className="font-semibold">{t('referenceLabel')}</dt>
                  <dd className="font-mono">
                    <bdi dir="ltr">{application.reference}</bdi>
                  </dd>
                </>
              )}
            </dl>
            {reason && (
              <Notice title={t('reasonLabel')}>
                <p>{reason}</p>
              </Notice>
            )}
            {EDITABLE_STATUSES.has(application.status) && (
              <p>
                <Link href={PORTAL_ROUTES.application} className="btn btn-primary">
                  {application.status === 'draft' ? t('continue') : t('answer')}
                </Link>
              </p>
            )}
            {!membership &&
              (application.status === 'rejected' || application.status === 'withdrawn') && (
                <p>
                  <Link href={PORTAL_ROUTES.application} className="btn btn-secondary">
                    {t('start')}
                  </Link>
                </p>
              )}
          </>
        ) : (
          <>
            <p>{t('noApplication')}</p>
            {!membership && (
              <p>
                <Link href={PORTAL_ROUTES.application} className="btn btn-primary">
                  {t('start')}
                </Link>
              </p>
            )}
          </>
        )}
      </Section>
      <Section id="history" title={t('historyTitle')} tone="white">
        {events.length === 0 ? (
          <p>{t('historyEmpty')}</p>
        ) : (
          <ol className="space-y-3">
            {events.map((item) => (
              <li key={item.id} className="border-s-4 border-line ps-3">
                <p className="font-semibold">
                  {isEventName(item.event) ? t(`event.${item.event}`) : item.event}
                </p>
                <p className="text-small text-slate">
                  <time dateTime={item.occurred_at}>{date(item.occurred_at)}</time>
                </p>
                {item.reason && <p>{item.reason}</p>}
              </li>
            ))}
          </ol>
        )}
      </Section>
    </>
  )
}
