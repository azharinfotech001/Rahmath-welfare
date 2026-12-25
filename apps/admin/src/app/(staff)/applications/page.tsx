import { formatDate } from '@rahmath/shared/dates'
import type { Locale } from '@rahmath/shared/i18n'
import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { requireAal2 } from '../../../auth/staff.ts'
import { firstParam, type SearchParams } from '../../../forms/params.ts'
import { MAX_QUEUE_ROWS, loadApplicationQueue } from '../../../membership/queries.ts'
import { canReadMembership, parseQueueFilter, type QueueFilter } from '../../../membership/rules.ts'

type Props = {
  readonly searchParams: Promise<SearchParams>
}

const FILTERS: readonly QueueFilter[] = ['open', 'decided', 'all']

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.membership')
  return { title: t('queueTitle') }
}

export default async function ApplicationQueuePage({ searchParams }: Props) {
  const [{ supabase, staff }, t, locale, params] = await Promise.all([
    requireAal2(),
    getTranslations('admin.membership'),
    getLocale(),
    searchParams,
  ])
  if (!staff?.isActive) {
    return null
  }
  if (!canReadMembership(staff)) {
    return (
      <div className="stack">
        <h1>{t('queueTitle')}</h1>
        <p className="measure">{t('forbidden')}</p>
      </div>
    )
  }
  const filter = parseQueueFilter(firstParam(params.filter))
  const queue = await loadApplicationQueue(supabase, filter)

  return (
    <div className="stack">
      <div className="page-header">
        <div className="stack">
          <h1>{t('queueTitle')}</h1>
          <p className="muted">{t('queueIntro')}</p>
        </div>
      </div>
      <nav aria-label={t('filterLabel')} className="filter-links">
        <ul>
          {FILTERS.map((option) => (
            <li key={option}>
              <Link
                href={option === 'open' ? '/applications' : `/applications?filter=${option}`}
                aria-current={option === filter ? 'page' : undefined}
              >
                {t(`filters.${option}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {queue.isTruncated ? (
        <p role="status" className="feedback">
          {t('truncated', { count: MAX_QUEUE_ROWS })}
        </p>
      ) : null}
      {queue.items.length === 0 ? (
        <p>{t(`empty.${filter}`)}</p>
      ) : (
        <div className="table-scroll" role="region" aria-labelledby="queue-caption" tabIndex={0}>
          <table className="data-table">
            <caption id="queue-caption">{t(`filters.${filter}`)}</caption>
            <thead>
              <tr>
                <th scope="col">{t('reference')}</th>
                <th scope="col">{t('applicant')}</th>
                <th scope="col">{t('district')}</th>
                <th scope="col">{t('status')}</th>
                <th scope="col">{t('submitted')}</th>
              </tr>
            </thead>
            <tbody>
              {queue.items.map((entry) => (
                <tr key={entry.id}>
                  <th scope="row">
                    <Link href={`/applications/${entry.id}`} dir="ltr">
                      {entry.reference ?? '—'}
                    </Link>
                  </th>
                  <td>{entry.fullName}</td>
                  <td>{entry.district ?? '—'}</td>
                  <td>{t(`applicationStatus.${entry.status}`)}</td>
                  <td>
                    {entry.submittedAt
                      ? formatDate(entry.submittedAt, locale as Locale, 'short')
                      : '—'}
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
