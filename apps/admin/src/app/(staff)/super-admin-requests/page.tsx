import { formatDate } from '@rahmath/shared/dates'
import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { hasAnyRole, requireAal2, STAFF_DIRECTORY_ROLES } from '../../../auth/staff.ts'
import { ReasonForm } from '../../../components/ReasonForm.tsx'
import { firstParam, type SearchParams } from '../../../forms/params.ts'
import { canDecide } from '../../../staff/directory.ts'
import { MAX_REQUEST_ROWS, loadSuperAdminRequests } from '../../../staff/queries.ts'
import { decideRequest } from './actions.ts'

type Props = {
  readonly searchParams: Promise<SearchParams>
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.requests')
  return { title: t('title') }
}

export default async function SuperAdminRequestsPage({ searchParams }: Props) {
  const [params, { supabase, staff }, t, locale] = await Promise.all([
    searchParams,
    requireAal2(),
    getTranslations('admin'),
    getLocale(),
  ])
  if (!staff?.isActive) {
    return null
  }
  if (!hasAnyRole(staff, STAFF_DIRECTORY_ROLES)) {
    return (
      <div className="stack">
        <h1>{t('requests.title')}</h1>
        <p className="measure">{t('requests.forbidden')}</p>
      </div>
    )
  }
  const { items, isTruncated } = await loadSuperAdminRequests(supabase)
  const outcome = firstParam(params.outcome)
  const person = (name: string | null) => name ?? t('requests.unknownPerson')
  const date = (value: string) => formatDate(value, locale, 'short')

  return (
    <div className="stack">
      <div className="page-header">
        <div className="stack">
          <h1>{t('requests.title')}</h1>
          <p className="muted measure">{t('requests.intro')}</p>
        </div>
      </div>
      {outcome === 'approved' || outcome === 'rejected' ? (
        <p role="status" className="feedback">
          {t(`requests.${outcome}`)}
        </p>
      ) : null}
      {isTruncated ? (
        <p role="status" className="feedback">
          {t('requests.truncated', { count: MAX_REQUEST_ROWS })}
        </p>
      ) : null}

      <section className="stack" aria-labelledby="pending-requests">
        <h2 id="pending-requests">{t('requests.pendingHeading')}</h2>
        {items.pending.length === 0 ? (
          <p>{t('requests.emptyPending')}</p>
        ) : (
          <ul className="panel-grid">
            {items.pending.map((request) => (
              <li key={request.id} className="panel stack">
                <h3 id={`request-${request.id}`}>
                  {t(`requests.change_${request.change}`)}: {person(request.targetName)}
                </h3>
                <dl className="stack">
                  <div>
                    <dt className="field-label">{t('requests.proposedBy')}</dt>
                    <dd>
                      {person(request.requesterName)} · {date(request.requestedAt)}
                    </dd>
                  </div>
                  <div>
                    <dt className="field-label">{t('requests.reason')}</dt>
                    <dd>{request.reason}</dd>
                  </div>
                </dl>
                {canDecide(staff, request) ? (
                  <ReasonForm
                    action={decideRequest}
                    hidden={{ requestId: request.id }}
                    labelledBy={`request-${request.id}`}
                    submitLabel={t('requests.decide')}
                    choice={{
                      name: 'decision',
                      options: [
                        { value: 'approve', label: t('requests.approve') },
                        { value: 'reject', label: t('requests.reject') },
                      ],
                    }}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="stack" aria-labelledby="decided-requests">
        <h2 id="decided-requests">{t('requests.decidedHeading')}</h2>
        {items.decided.length === 0 ? (
          <p>{t('requests.emptyDecided')}</p>
        ) : (
          <div
            className="table-scroll"
            role="region"
            aria-labelledby="decided-requests"
            tabIndex={0}
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">{t('requests.change')}</th>
                  <th scope="col">{t('requests.target')}</th>
                  <th scope="col">{t('requests.proposedBy')}</th>
                  <th scope="col">{t('requests.decidedBy')}</th>
                  <th scope="col">{t('requests.outcome')}</th>
                  <th scope="col">{t('requests.reason')}</th>
                </tr>
              </thead>
              <tbody>
                {items.decided.map((request) => (
                  <tr key={request.id}>
                    <td>{t(`requests.change_${request.change}`)}</td>
                    <td>{person(request.targetName)}</td>
                    <td>
                      {person(request.requesterName)} · {date(request.requestedAt)}
                    </td>
                    <td>
                      {person(request.deciderName)}
                      {request.decidedAt ? ` · ${date(request.decidedAt)}` : ''}
                    </td>
                    <td>{t(`requests.status_${request.status}`)}</td>
                    <td>{request.decisionReason ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
