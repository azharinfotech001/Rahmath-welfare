import { formatDate } from '@rahmath/shared/dates'
import type { Locale } from '@rahmath/shared/i18n'
import { getLocale, getTranslations } from 'next-intl/server'
import type { HistoryEntry } from './queries.ts'

type Props = {
  readonly entries: readonly HistoryEntry[]
}

/** What happened to an application or membership, newest first, with who did it and why. */
export async function History({ entries }: Props) {
  const [t, locale] = await Promise.all([getTranslations('admin.membership'), getLocale()])
  const eventLabel = (event: string): string => {
    const key = `events.${event}` as 'events.submitted'
    return t.has(key) ? t(key) : event
  }
  return (
    <section className="panel stack" aria-labelledby="history">
      <h2 id="history">{t('historyHeading')}</h2>
      {entries.length === 0 ? (
        <p>{t('noHistory')}</p>
      ) : (
        <ol className="stack">
          {entries.map((entry) => (
            <li key={entry.id}>
              <strong>{eventLabel(entry.event)}</strong>{' '}
              <span className="muted">
                {formatDate(entry.occurredAt, locale as Locale, 'short')}
                {entry.actorName ? ` · ${entry.actorName}` : ''}
              </span>
              {entry.reason ? <p>{entry.reason}</p> : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
