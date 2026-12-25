import { formatDate } from '@rahmath/shared/dates'
import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { z } from 'zod'
import { hasAnyRole, requireAal2, STAFF_DIRECTORY_ROLES } from '../../../../auth/staff.ts'
import { ReasonForm } from '../../../../components/ReasonForm.tsx'
import { availableActions } from '../../../../staff/directory.ts'
import { loadStaffMember } from '../../../../staff/queries.ts'
import { grantRole, requestSuperAdminChange, revokeRole, setStaffStatus } from '../actions.ts'

type Props = {
  readonly params: Promise<{ userId: string }>
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.staff')
  return { title: t('title') }
}

export default async function StaffMemberPage({ params }: Props) {
  const [{ userId }, { supabase, staff }, t, locale] = await Promise.all([
    params,
    requireAal2(),
    getTranslations('admin'),
    getLocale(),
  ])
  if (!staff?.isActive) {
    return null
  }
  if (!hasAnyRole(staff, STAFF_DIRECTORY_ROLES)) {
    return <p className="measure">{t('staff.forbidden')}</p>
  }
  const backLink = (
    <p>
      <Link href="/staff">{t('staff.backToList')}</Link>
    </p>
  )
  const member = z.uuid().safeParse(userId).success ? await loadStaffMember(supabase, userId) : null
  if (!member) {
    return (
      <div className="stack">
        {backLink}
        <h1>{t('staff.title')}</h1>
        <p>{t('staff.notFound')}</p>
      </div>
    )
  }

  const actions = availableActions(staff, member)
  const roleOption = (role: (typeof actions.grantable)[number]) => ({
    value: role,
    label: t(`roles.${role}`),
  })
  const ids = { userId: member.userId }
  // An inactive member is only offered reactivation; roles change once they are active again.
  const canChangeRoles = actions.canManage && member.isActive

  return (
    <div className="stack">
      {backLink}
      <div className="page-header">
        <div className="stack">
          <h1>{member.fullName}</h1>
          <p className="muted">
            {[member.designation, member.isActive ? t('staff.active') : t('staff.inactive')]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      </div>
      {actions.canManage ? null : <p className="feedback">{t('staff.readOnly')}</p>}

      {/* Keys keep each form, and its last message, in place when other sections come and go.
          Grant and revoke stay while the viewer can manage, even with nothing left to choose. */}
      <div className="panel-grid">
        <section key="roles" className="panel stack" aria-labelledby="roles-held">
          <h2 id="roles-held">{t('staff.rolesHeading')}</h2>
          {member.roles.length > 0 ? (
            <ul className="stack">
              {member.roles.map((held) => (
                <li key={held.role}>
                  <span className="tag">{t(`roles.${held.role}`)}</span>{' '}
                  <span className="muted">
                    {t('staff.since', { date: formatDate(held.grantedAt, locale, 'short') })}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>{t('staff.none')}</p>
          )}
        </section>

        {canChangeRoles ? (
          <section key="grant" className="panel stack" aria-labelledby="grant-role">
            <h2 id="grant-role">{t('staff.grantHeading')}</h2>
            <ReasonForm
              action={grantRole}
              hidden={ids}
              submitLabel={t('staff.grant')}
              select={{
                name: 'role',
                label: t('staff.role'),
                placeholder: t('staff.chooseRole'),
                options: actions.grantable.map(roleOption),
                emptyText: t('staff.nothingToGrant'),
              }}
            />
          </section>
        ) : null}

        {canChangeRoles ? (
          <section key="revoke" className="panel stack" aria-labelledby="revoke-role">
            <h2 id="revoke-role">{t('staff.revokeHeading')}</h2>
            <ReasonForm
              action={revokeRole}
              hidden={ids}
              submitLabel={t('staff.revokeSubmit')}
              select={{
                name: 'role',
                label: t('staff.revokeRole'),
                placeholder: t('staff.chooseRole'),
                options: actions.revocable.map((held) => roleOption(held.role)),
                emptyText: t('staff.nothingToRevoke'),
              }}
            />
          </section>
        ) : null}

        {actions.statusChange ? (
          <section key="status" className="panel stack" aria-labelledby="staff-status">
            <h2 id="staff-status">{t('staff.statusHeading')}</h2>
            <p className="muted">{t('staff.statusHint')}</p>
            <ReasonForm
              action={setStaffStatus}
              hidden={{ ...ids, makeActive: String(actions.statusChange === 'reactivate') }}
              submitLabel={
                actions.statusChange === 'reactivate'
                  ? t('staff.reactivate')
                  : t('staff.deactivate')
              }
            />
          </section>
        ) : null}

        {actions.superAdminChange ? (
          <section key="super-admin" className="panel stack" aria-labelledby="super-admin">
            <h2 id="super-admin">{t('staff.superAdminHeading')}</h2>
            <p className="muted">{t('staff.superAdminHint')}</p>
            <ReasonForm
              action={requestSuperAdminChange}
              hidden={{ ...ids, change: actions.superAdminChange }}
              submitLabel={
                actions.superAdminChange === 'grant'
                  ? t('staff.requestGrant')
                  : t('staff.requestRevoke')
              }
            />
          </section>
        ) : null}
      </div>
    </div>
  )
}
