import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { LanguageSwitcher } from './LanguageSwitcher.tsx'

type Props = {
  readonly title: string
  readonly intro?: string
  readonly children: ReactNode
}

/** The frame for sign-in, the authenticator step and accepting an invitation. */
export async function AuthShell({ title, intro, children }: Props) {
  const t = await getTranslations('admin.shell')
  return (
    <div className="auth-page">
      <main id="main" tabIndex={-1} className="auth-card stack">
        <p className="app-name">{t('appName')}</p>
        <h1>{title}</h1>
        {intro ? <p>{intro}</p> : null}
        {children}
      </main>
      <LanguageSwitcher />
    </div>
  )
}
