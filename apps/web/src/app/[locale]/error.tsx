'use client'

import { useTranslations } from 'next-intl'

type Props = {
  error: unknown
  retry: () => void
}

/**
 * Shown when a page fails to render. retry() re-fetches the server content. Details stay in
 * the server log, never on screen.
 */
export default function ErrorPage({ retry }: Props) {
  const t = useTranslations('errors')
  return (
    <div className="mx-auto max-w-6xl px-4 py-16">
      <h1 className="section-heading">{t('errorTitle')}</h1>
      <p className="measure mt-4">{t('errorBody')}</p>
      <button type="button" className="btn btn-primary mt-6" onClick={() => retry()}>
        {t('retry')}
      </button>
    </div>
  )
}
