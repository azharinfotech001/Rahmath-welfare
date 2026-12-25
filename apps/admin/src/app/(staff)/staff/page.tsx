import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { hasAnyRole, requireAal2, STAFF_DIRECTORY_ROLES } from '../../../auth/staff.ts'
import { MAX_STAFF_ROWS, loadStaffDirectory } from '../../../staff/queries.ts'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.staff')
  return { title: t('title') }
}

export default async function StaffListPage() {
  const [{ supabase, staff }, t] = await Promise.all([requireAal2(), getTranslations('admin')])
  if (!staff?.isActive) {
    return null
  }
  if (!hasAnyRole(staff, STAFF_DIRECTORY_ROLES)) {
    return (
      <div className="stack">
        <h1>{t('staff.title')}</h1>
        <p className="measure">{t('staff.forbidden')}</p>
      </div>
    )
  }
  const directory = await loadStaffDirectory(supabase)
  const isSuperAdmin = hasAnyRole(staff, ['super_admin'])

  return (
    <div className="stack">
      <div className="page-header">
        <div className="stack">
          <h1>{t('staff.title')}</h1>
          <p className="muted">{t('staff.intro')}</p>
        </div>
        {isSuperAdmin ? (
          <Link href="/staff/invite" className="btn btn-primary">
            {t('staff.invite')}
          </Link>
        ) : null}
      </div>
      {directory.isTruncated ? (
        <p role="status" className="feedback">
          {t('staff.truncated', { count: MAX_STAFF_ROWS })}
        </p>
      ) : null}
      {directory.items.length === 0 ? (
        <p>{t('staff.empty')}</p>
      ) : (
        <div className="table-scroll" role="region" aria-labelledby="staff-caption" tabIndex={0}>
          <table className="data-table">
            <caption id="staff-caption">{t('staff.tableCaption')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('staff.name')}</th>
                <th scope="col">{t('staff.designation')}</th>
                <th scope="col">{t('staff.status')}</th>
                <th scope="col">{t('staff.roles')}</th>
              </tr>
            </thead>
            <tbody>
              {directory.items.map((member) => (
                <tr key={member.userId}>
                  <th scope="row">
                    <Link href={`/staff/${member.userId}`}>{member.fullName}</Link>
                  </th>
                  <td>{member.designation ?? '—'}</td>
                  <td>{member.isActive ? t('staff.active') : t('staff.inactive')}</td>
                  <td>
                    {member.roles.length > 0
                      ? member.roles.map((held) => t(`roles.${held.role}`)).join(', ')
                      : t('staff.none')}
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
