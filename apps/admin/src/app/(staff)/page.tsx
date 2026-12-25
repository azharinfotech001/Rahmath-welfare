import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { requireAal2 } from '../../auth/staff.ts'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.dashboard')
  return { title: t('title') }
}

/** No society figures yet: they will come from the ledger, never be typed in or invented here. */
export default async function DashboardPage() {
  const [{ staff }, t] = await Promise.all([requireAal2(), getTranslations('admin')])
  if (!staff?.isActive) {
    return null
  }
  return (
    <div className="stack">
      <div className="page-header">
        <div className="stack">
          <h1>{t('dashboard.title')}</h1>
          <p>{t('dashboard.welcome', { name: staff.fullName })}</p>
        </div>
      </div>
      <div className="panel-grid">
        <section className="panel stack" aria-labelledby="your-roles">
          <h2 id="your-roles">{t('dashboard.yourRoles')}</h2>
          {staff.roles.length > 0 ? (
            <ul className="tag-list">
              {staff.roles.map((role) => (
                <li key={role} className="tag">
                  {t(`roles.${role}`)}
                </li>
              ))}
            </ul>
          ) : (
            <p>{t('dashboard.noRoles')}</p>
          )}
        </section>
        <section className="panel">
          <p className="muted">{t('dashboard.figuresPending')}</p>
        </section>
      </div>
    </div>
  )
}
