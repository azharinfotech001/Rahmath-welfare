import { formatDate } from '@rahmath/shared/dates'
import type { Locale } from '@rahmath/shared/i18n'
import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { requireAal2 } from '../../../auth/staff.ts'
import { MAX_MEMBER_ROWS, loadMembers } from '../../../membership/queries.ts'
import { canReadMembership } from '../../../membership/rules.ts'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.membership')
  return { title: t('membersTitle') }
}

export default async function MembersPage() {
  const [{ supabase, staff }, t, locale] = await Promise.all([
    requireAal2(),
    getTranslations('admin.membership'),
    getLocale(),
  ])
  if (!staff?.isActive) {
    return null
  }
  if (!canReadMembership(staff)) {
    return (
      <div className="stack">
        <h1>{t('membersTitle')}</h1>
        <p className="measure">{t('forbidden')}</p>
      </div>
    )
  }
  const members = await loadMembers(supabase)

  return (
    <div className="stack">
      <div className="page-header">
        <div className="stack">
          <h1>{t('membersTitle')}</h1>
          <p className="muted">{t('membersIntro')}</p>
        </div>
      </div>
      {members.isTruncated ? (
        <p role="status" className="feedback">
          {t('membersTruncated', { count: MAX_MEMBER_ROWS })}
        </p>
      ) : null}
      {members.items.length === 0 ? (
        <p>{t('noMembers')}</p>
      ) : (
        <div className="table-scroll" role="region" aria-labelledby="members-caption" tabIndex={0}>
          <table className="data-table">
            <caption id="members-caption">{t('membersCaption')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('memberNo')}</th>
                <th scope="col">{t('name')}</th>
                <th scope="col">{t('district')}</th>
                <th scope="col">{t('membershipStatusLabel')}</th>
                <th scope="col">{t('memberSince')}</th>
              </tr>
            </thead>
            <tbody>
              {members.items.map((member) => (
                <tr key={member.id}>
                  <th scope="row">
                    <Link href={`/members/${member.id}`} dir="ltr">
                      {member.memberNo}
                    </Link>
                  </th>
                  <td>{member.fullName}</td>
                  <td>{member.district ?? '—'}</td>
                  <td>
                    {member.status ? t(`membershipStatus.${member.status}`) : t('noMembership')}
                  </td>
                  <td>
                    {member.startedOn
                      ? formatDate(member.startedOn, locale as Locale, 'short')
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
