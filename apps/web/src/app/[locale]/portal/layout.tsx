import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { resolveLocale } from '../../../i18n/locale.ts'
import { signOut } from '../../../portal/actions.ts'
import { PortalNav } from '../../../portal/components/PortalNav.tsx'
import { requireMember } from '../../../portal/data.ts'
import { requirePortal } from '../../../portal/supabase.ts'

interface Props {
  readonly children: ReactNode
  readonly params: Promise<{ locale: string }>
}

/** Every portal page is private: never indexed, never followed. */
export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  const locale = await resolveLocale(params)
  const t = await getTranslations({ locale, namespace: 'pages.portal' })
  return { title: t('title'), robots: { index: false, follow: false } }
}

export default async function PortalLayout({ children, params }: Props) {
  requirePortal()
  const locale = await resolveLocale(params)
  // The proxy already sent signed-out visitors to the login page; this checks again.
  await requireMember(locale)
  const t = await getTranslations({ locale, namespace: 'portal.nav' })
  return (
    <>
      <div className="border-b border-line bg-off-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3">
          <PortalNav
            label={t('label')}
            links={{
              home: t('home'),
              application: t('application'),
              documents: t('documents'),
              declaration: t('declaration'),
              card: t('card'),
            }}
          />
          <form action={signOut}>
            <input type="hidden" name="locale" value={locale} />
            <button type="submit" className="btn btn-secondary">
              {t('signOut')}
            </button>
          </form>
        </div>
      </div>
      {children}
    </>
  )
}
