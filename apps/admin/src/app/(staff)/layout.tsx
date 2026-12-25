import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { hasAnyRole, requireAal2, STAFF_DIRECTORY_ROLES } from '../../auth/staff.ts'
import { LanguageSwitcher } from '../../components/LanguageSwitcher.tsx'
import { canReadMembership } from '../../membership/rules.ts'
import { SignOutButton } from '../../components/SignOutButton.tsx'
import { StaffNav, type NavItem } from '../../components/StaffNav.tsx'

type Props = {
  readonly children: ReactNode
}

/**
 * The frame for signed-in staff. requireAal2 sends anyone below aal2 away; every page under
 * this layout calls it again, because a layout is not re-rendered on every navigation.
 */
export default async function StaffLayout({ children }: Props) {
  const [{ staff }, t] = await Promise.all([requireAal2(), getTranslations('admin')])
  const hasAccess = staff !== null && staff.isActive
  const items: NavItem[] = [{ href: '/', label: t('shell.dashboard') }]
  if (staff?.isActive && canReadMembership(staff)) {
    items.push(
      { href: '/applications', label: t('shell.applications') },
      { href: '/members', label: t('shell.members') },
    )
  }
  if (hasAnyRole(staff, STAFF_DIRECTORY_ROLES)) {
    items.push(
      { href: '/staff', label: t('shell.staff') },
      { href: '/super-admin-requests', label: t('shell.superAdminRequests') },
    )
  }

  return (
    <>
      <header className="surface-dark admin-header">
        <div className="admin-header-inner">
          <p className="app-name">{t('shell.appName')}</p>
          {hasAccess ? <StaffNav label={t('shell.navLabel')} items={items} /> : null}
          <div className="admin-session">
            {staff ? <span>{t('shell.signedInAs', { name: staff.fullName })}</span> : null}
            <SignOutButton />
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="admin-main">
        {hasAccess ? (
          children
        ) : (
          <div className="stack">
            <h1>{t('noAccess.title')}</h1>
            <p className="measure">{t('noAccess.body')}</p>
          </div>
        )}
      </main>
      <footer className="admin-main">
        <LanguageSwitcher />
      </footer>
    </>
  )
}
