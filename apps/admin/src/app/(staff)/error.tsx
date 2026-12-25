'use client'

import { useTranslations } from 'next-intl'

type Props = {
  readonly error: unknown
  readonly retry: () => void
}

/**
 * A staff page that fails to render. It shows inside the staff layout's <main>, so the header,
 * navigation and sign-out stay usable. Details stay in the server log, never on screen.
 */
export default function StaffErrorPage({ retry }: Props) {
  const t = useTranslations('admin.error')
  return (
    <div className="stack">
      <h1>{t('title')}</h1>
      <p>{t('body')}</p>
      <button type="button" className="btn btn-primary" onClick={() => retry()}>
        {t('retry')}
      </button>
    </div>
  )
}
