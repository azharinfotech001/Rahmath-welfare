import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { hasAnyRole, requireAal2 } from '../../../../auth/staff.ts'
import { InviteForm } from './InviteForm.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.invite')
  return { title: t('title') }
}

export default async function InvitePage() {
  const [{ staff }, t] = await Promise.all([requireAal2(), getTranslations('admin')])
  if (!staff?.isActive) {
    return null
  }
  return (
    <div className="stack">
      <p>
        <Link href="/staff">{t('staff.backToList')}</Link>
      </p>
      <h1>{t('invite.title')}</h1>
      {hasAnyRole(staff, ['super_admin']) ? (
        <>
          <p className="measure">{t('invite.intro')}</p>
          <div className="panel measure">
            <InviteForm />
          </div>
        </>
      ) : (
        <p className="measure">{t('invite.forbidden')}</p>
      )}
    </div>
  )
}
