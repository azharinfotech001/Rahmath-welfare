import { formatDate } from '@rahmath/shared/dates'
import type { Locale } from '@rahmath/shared/i18n'
import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { z } from 'zod'
import { requireAal2 } from '../../../../auth/staff.ts'
import { ReasonForm } from '../../../../components/ReasonForm.tsx'
import { firstParam, type SearchParams } from '../../../../forms/params.ts'
import { History } from '../../../../membership/History.tsx'
import { loadMemberDetail } from '../../../../membership/queries.ts'
import { canReadMembership, memberActions, memberOutcome } from '../../../../membership/rules.ts'
import { setMemberStatus } from '../actions.ts'

type Props = {
  readonly params: Promise<{ memberId: string }>
  readonly searchParams: Promise<SearchParams>
}

const MEMBERSHIP_REASON_MAX_LENGTH = 1000

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.membership')
  return { title: t('membersTitle') }
}

export default async function MemberPage({ params, searchParams }: Props) {
  const [{ memberId }, query, { supabase, staff }, t, locale] = await Promise.all([
    params,
    searchParams,
    requireAal2(),
    getTranslations('admin.membership'),
    getLocale(),
  ])
  if (!staff?.isActive) {
    return null
  }
  if (!canReadMembership(staff)) {
    return <p className="measure">{t('forbidden')}</p>
  }
  const backLink = (
    <p>
      <Link href="/members">{t('backToMembers')}</Link>
    </p>
  )
  const member = z.uuid().safeParse(memberId).success
    ? await loadMemberDetail(supabase, memberId)
    : null
  if (!member) {
    return (
      <div className="stack">
        {backLink}
        <h1>{t('membersTitle')}</h1>
        <p>{t('memberNotFound')}</p>
      </div>
    )
  }
  const statusChange = memberActions(staff, member)
  const outcome = memberOutcome(firstParam(query.outcome), member.status)

  return (
    <div className="stack">
      {backLink}
      <div className="page-header">
        <div className="stack">
          <h1>{member.fullName}</h1>
          <p className="muted">
            <span dir="ltr">{member.memberNo}</span> ·{' '}
            {member.status ? t(`membershipStatus.${member.status}`) : t('noMembership')}
            {member.startedOn
              ? ` · ${t('since', { date: formatDate(member.startedOn, locale as Locale, 'short') })}`
              : ''}
          </p>
        </div>
      </div>
      {/* Always in the page, so screen readers announce the outcome when it appears. */}
      <div role="status" className={outcome ? 'feedback' : undefined}>
        {outcome ? <p>{t(outcome)}</p> : null}
      </div>
      {member.statusReason ? (
        <p className="feedback">{t('statusReason', { reason: member.statusReason })}</p>
      ) : null}
      {member.applicationId ? (
        <p>
          <Link href={`/applications/${member.applicationId}`}>{t('openApplication')}</Link>
        </p>
      ) : null}
      {statusChange ? null : <p className="feedback">{t('memberReadOnly')}</p>}

      <div className="panel-grid">
        {statusChange ? (
          <section key="status" className="panel stack" aria-labelledby="member-status">
            <h2 id="member-status">
              {statusChange === 'suspend' ? t('suspendHeading') : t('reinstateHeading')}
            </h2>
            <p className="muted">
              {statusChange === 'suspend' ? t('suspendHint') : t('reinstateHint')}
            </p>
            <ReasonForm
              action={setMemberStatus}
              hidden={{
                memberId: member.id,
                status: statusChange === 'suspend' ? 'suspended' : 'active',
              }}
              submitLabel={statusChange === 'suspend' ? t('suspend') : t('reinstate')}
              reasonHint={t('memberReadsReason')}
              reasonMaxLength={MEMBERSHIP_REASON_MAX_LENGTH}
            />
          </section>
        ) : null}
        <History key="history" entries={member.history} />
      </div>
    </div>
  )
}
