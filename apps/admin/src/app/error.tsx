'use client'

import { useTranslations } from 'next-intl'

type Props = {
  readonly error: unknown
  readonly retry: () => void
}

/** Shown when a page fails to render. Details stay in the server log, never on screen. */
export default function ErrorPage({ retry }: Props) {
  const t = useTranslations('admin.error')
  return (
    <main id="main" tabIndex={-1} className="admin-main stack">
      <h1>{t('title')}</h1>
      <p>{t('body')}</p>
      <button type="button" className="btn btn-primary" onClick={() => retry()}>
        {t('retry')}
      </button>
    </main>
  )
}
