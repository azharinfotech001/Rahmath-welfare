import { formatDate } from '@rahmath/shared/dates'
import type { Locale } from '@rahmath/shared/i18n'
import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { z } from 'zod'
import { requireAal2 } from '../../../../auth/staff.ts'
import { ActionForm } from '../../../../components/ActionForm.tsx'
import { ReasonForm } from '../../../../components/ReasonForm.tsx'
import { firstParam, type SearchParams } from '../../../../forms/params.ts'
import { History } from '../../../../membership/History.tsx'
import { loadApplicationDetail, type ApplicationDetail } from '../../../../membership/queries.ts'
import {
  applicationActions,
  applicationOutcome,
  canReadMembership,
} from '../../../../membership/rules.ts'
import {
  approveApplication,
  rejectApplication,
  requestInformation,
  startReview,
} from '../actions.ts'
import { DocumentReview } from './DocumentReview.tsx'

type Props = {
  readonly params: Promise<{ applicationId: string }>
  readonly searchParams: Promise<SearchParams>
}

const MEMBERSHIP_REASON_MAX_LENGTH = 1000
const BYTES_PER_KB = 1024

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.membership')
  return { title: t('applicationTitle') }
}

export default async function ApplicationPage({ params, searchParams }: Props) {
  const [{ applicationId }, query, { supabase, staff }, t, locale] = await Promise.all([
    params,
    searchParams,
    requireAal2(),
    getTranslations('admin.membership'),
    getLocale(),
  ])
  if (!staff?.isActive) {
    return null
  }
  if (!canReadMembership(staff)) {
    return <p className="measure">{t('forbidden')}</p>
  }
  const backLink = (
    <p>
      <Link href="/applications">{t('backToQueue')}</Link>
    </p>
  )
  const application = z.uuid().safeParse(applicationId).success
    ? await loadApplicationDetail(supabase, applicationId)
    : null
  if (!application) {
    return (
      <div className="stack">
        {backLink}
        <h1>{t('applicationTitle')}</h1>
        <p>{t('applicationNotFound')}</p>
      </div>
    )
  }

  const actions = applicationActions(staff, application)
  const outcome = applicationOutcome(firstParam(query.outcome), application.status)
  const ids = { applicationId: application.id }
  const date = (value: string) => formatDate(value, locale as Locale, 'short')
  const isReadOnly =
    !actions.isOwnApplication &&
    !actions.canStartReview &&
    !actions.canRequestInfo &&
    !actions.canReject

  return (
    <div className="stack">
      {backLink}
      <div className="page-header">
        <div className="stack">
          <h1>{application.fullName}</h1>
          <p className="muted">
            <span dir="ltr">{application.reference ?? '—'}</span> ·{' '}
            {t(`applicationStatus.${application.status}`)}
          </p>
        </div>
      </div>
      {/* Always in the page, so screen readers announce the outcome when it appears. */}
      <div role="status" className={outcome ? 'feedback' : undefined}>
        {outcome ? <p>{t(outcome, { memberNo: application.memberNo ?? '—' })}</p> : null}
      </div>
      {actions.isOwnApplication ? <p className="feedback">{t('ownApplication')}</p> : null}
      {isReadOnly ? <p className="feedback">{t('readOnly')}</p> : null}
      {application.decisionReason ? (
        <p className="feedback">{t('decisionReason', { reason: application.decisionReason })}</p>
      ) : null}
      {application.memberId ? (
        <p>
          <Link href={`/members/${application.memberId}`}>{t('openMember')}</Link>
        </p>
      ) : null}

      <div className="panel-grid">
        <ApplicantDetails application={application} t={t} date={date} />

        <section key="documents" className="panel stack" aria-labelledby="documents">
          <h2 id="documents">{t('documentsHeading')}</h2>
          {application.documents.length === 0 ? <p>{t('noDocuments')}</p> : null}
          <ul className="stack">
            {application.documents.map((document) => (
              <li key={document.id} className="stack">
                <h3 id={`document-${document.id}`}>{t(`documentKind.${document.kind}`)}</h3>
                <p className="muted">
                  {document.mimeType === 'application/pdf' ? 'PDF' : t('image')} ·{' '}
                  {t('kilobytes', {
                    size: Math.max(1, Math.ceil(document.sizeBytes / BYTES_PER_KB)),
                  })}
                  {document.uploadedAt ? ` · ${date(document.uploadedAt)}` : ''}
                </p>
                <p>
                  {t(`documentStatus.${document.status}`)}
                  {document.reviewerName && document.reviewedAt
                    ? ` · ${t('reviewedBy', { name: document.reviewerName, date: date(document.reviewedAt) })}`
                    : ''}
                </p>
                {document.reviewNote ? (
                  <p>{t('noteShown', { note: document.reviewNote })}</p>
                ) : null}
                {document.uploadedAt ? (
                  <p>
                    {/* Opening a document is recorded (document_access_log), so it is a plain
                        link the officer chooses to follow, never prefetched. */}
                    <a href={`/documents/${document.id}`} target="_blank" rel="noopener noreferrer">
                      {t('openDocument')}
                    </a>{' '}
                    <span className="muted">{t('openDocumentHint')}</span>
                  </p>
                ) : null}
                {actions.canReviewDocuments && document.uploadedAt ? (
                  <DocumentReview
                    applicationId={application.id}
                    documentId={document.id}
                    labelledBy={`document-${document.id}`}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        </section>

        {actions.canStartReview ? (
          <section key="start" className="panel stack" aria-labelledby="start-review">
            <h2 id="start-review">{t('startReviewHeading')}</h2>
            <p className="muted">{t('startReviewHint')}</p>
            <ActionForm action={startReview} hidden={ids} submitLabel={t('startReview')} />
          </section>
        ) : null}

        {actions.canApprove || actions.approvalBlocker ? (
          <section key="approve" className="panel stack" aria-labelledby="approve">
            <h2 id="approve">{t('approveHeading')}</h2>
            {actions.approvalBlocker ? (
              <p>{t(`approvalBlocker.${actions.approvalBlocker}`)}</p>
            ) : (
              <>
                <p className="muted">{t('approveHint')}</p>
                <ActionForm action={approveApplication} hidden={ids} submitLabel={t('approve')} />
              </>
            )}
          </section>
        ) : null}

        {actions.canRequestInfo ? (
          <section key="info" className="panel stack" aria-labelledby="request-info">
            <h2 id="request-info">{t('requestInfoHeading')}</h2>
            <ReasonForm
              action={requestInformation}
              hidden={ids}
              submitLabel={t('requestInfo')}
              reasonHint={t('applicantReadsReason')}
              reasonMaxLength={MEMBERSHIP_REASON_MAX_LENGTH}
            />
          </section>
        ) : null}

        {actions.canReject ? (
          <section key="reject" className="panel stack" aria-labelledby="reject">
            <h2 id="reject">{t('rejectHeading')}</h2>
            <ReasonForm
              action={rejectApplication}
              hidden={ids}
              submitLabel={t('reject')}
              reasonHint={t('applicantReadsReason')}
              reasonMaxLength={MEMBERSHIP_REASON_MAX_LENGTH}
            />
          </section>
        ) : null}

        <History entries={application.history} />
      </div>
    </div>
  )
}

type Translate = Awaited<ReturnType<typeof getTranslations<'admin.membership'>>>

function ApplicantDetails({
  application,
  t,
  date,
}: {
  readonly application: ApplicationDetail
  readonly t: Translate
  readonly date: (value: string) => string
}) {
  const rows: readonly (readonly [string, string | null, boolean?])[] = [
    [t('mobile'), application.mobileNumber, true],
    [t('dateOfBirth'), application.dateOfBirth ? date(application.dateOfBirth) : null],
    [t('address'), application.addressLine],
    [t('district'), application.district],
    [t('pinCode'), application.pinCode, true],
    [t('occupation'), application.occupation],
    [t('email'), application.email, true],
    [t('submitted'), application.submittedAt ? date(application.submittedAt) : null],
  ]
  return (
    <section className="panel stack" aria-labelledby="details">
      <h2 id="details">{t('detailsHeading')}</h2>
      <dl className="details">
        {rows.map(([label, value, isLatin]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd dir={isLatin && value ? 'ltr' : undefined}>{value ?? '—'}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
