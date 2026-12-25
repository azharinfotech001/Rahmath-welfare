import { Notice } from '@rahmath/ui-web'
import { getFormatter, getTranslations } from 'next-intl/server'
import { PageIntro } from '../../../../components/PageIntro.tsx'
import { Link } from '../../../../i18n/navigation.ts'
import { resolveLocale, type LocaleParams } from '../../../../i18n/locale.ts'
import {
  EDITABLE_STATUSES,
  loadApplication,
  loadDocuments,
  requireMember,
  type MemberDocument,
} from '../../../../portal/data.ts'
import { Announcement } from '../../../../portal/components/Announcement.tsx'
import { PORTAL_ROUTES } from '../../../../portal/paths.ts'
import { RemoveDocument } from './RemoveDocument.tsx'
import { UploadForm } from './UploadForm.tsx'

const KINDS = ['identity_proof', 'address_proof', 'photo', 'other'] as const
const BYTES_PER_KB = 1024

type Props = LocaleParams & {
  readonly searchParams: Promise<{ removed?: string }>
}

type Translate = Awaited<ReturnType<typeof getTranslations<'portal'>>>
type Formatter = Awaited<ReturnType<typeof getFormatter>>

export default async function DocumentsPage({ params, searchParams }: Props) {
  const [locale, { removed }] = await Promise.all([resolveLocale(params), searchParams])
  const member = await requireMember(locale)
  const application = await loadApplication(member)
  const t = await getTranslations({ locale, namespace: 'portal' })
  const format = await getFormatter({ locale })

  if (!application) {
    return (
      <>
        <PageIntro title={t('documents.title')} lead={t('documents.lead')} />
        <div className="mx-auto max-w-6xl px-4 py-10">
          <p>
            <Link href={PORTAL_ROUTES.application} className="btn btn-primary">
              {t('home.start')}
            </Link>
          </p>
        </div>
      </>
    )
  }

  const documents = await loadDocuments(member, application.id)
  const isEditable = EDITABLE_STATUSES.has(application.status)
  return (
    <>
      <PageIntro title={t('documents.title')} lead={t('documents.lead')} />
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10">
        {isEditable ? (
          <UploadForm
            locale={locale}
            labels={{
              kindLabel: t('documents.kindLabel'),
              kinds: KINDS.map((kind) => [kind, t(`documents.kind.${kind}`)]),
              fileLabel: t('documents.fileLabel'),
              fileHint: t('documents.fileHint'),
              upload: t('documents.upload'),
              working: t('form.working'),
              tooLarge: t('errors.fileTooLarge'),
            }}
          />
        ) : (
          <Notice title={t('home.statusLabel')}>
            <p>{t('errors.applicationLocked')}</p>
          </Notice>
        )}
        <Notice title={t('register.aadhaarTitle')}>
          <p>{t('register.aadhaarBody')}</p>
        </Notice>
        <DocumentList
          documents={documents}
          isEditable={isEditable}
          isRemoved={removed === '1'}
          locale={locale}
          t={t}
          format={format}
        />
        {isEditable && documents.length > 0 && (
          <p>
            <Link href={PORTAL_ROUTES.declaration} className="btn btn-primary">
              {t('documents.next')}
            </Link>
          </p>
        )}
      </div>
    </>
  )
}

interface ListProps {
  readonly documents: readonly MemberDocument[]
  readonly isEditable: boolean
  readonly isRemoved: boolean
  readonly locale: string
  readonly t: Translate
  readonly format: Formatter
}

function DocumentList({ documents, isEditable, isRemoved, locale, t, format }: ListProps) {
  return (
    <section aria-labelledby="documents-heading" className="grid gap-4">
      <h2 id="documents-heading" className="font-heading text-xl font-bold text-navy">
        {t('documents.listTitle')}
      </h2>
      {isRemoved && <Announcement message={t('documents.removed')} />}
      {documents.length === 0 ? (
        <p>{t('documents.empty')}</p>
      ) : (
        <ul className="grid gap-4">
          {documents.map((document) => (
            <DocumentEntry
              key={document.id}
              document={document}
              isEditable={isEditable}
              locale={locale}
              t={t}
              format={format}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

interface EntryProps {
  readonly document: MemberDocument
  readonly isEditable: boolean
  readonly locale: string
  readonly t: Translate
  readonly format: Formatter
}

function DocumentEntry({ document, isEditable, locale, t, format }: EntryProps) {
  const uploaded = format.dateTime(new Date(document.created_at), { dateStyle: 'medium' })
  const kind = t(`documents.kind.${document.kind}`)
  // A verified document stays: the database removes only unchecked or refused ones.
  const canRemove = isEditable && document.status !== 'verified'
  return (
    <li className="grid gap-2 rounded-card border border-line bg-white p-4">
      <p className="font-semibold">{kind}</p>
      <p className="text-small text-slate">
        {document.mime_type.replace('application/', '').replace('image/', '').toUpperCase()}
        {' · '}
        {t('documents.sizeKb', {
          size: format.number(Math.ceil(document.size_bytes / BYTES_PER_KB)),
        })}
        {' · '}
        <time dateTime={document.created_at}>{uploaded}</time>
      </p>
      <p>
        <span className="font-semibold">{t('documents.statusLabel')}: </span>
        {document.uploaded_at
          ? t(`documents.status.${document.status}`)
          : t('documents.unfinished')}
      </p>
      {document.status === 'rejected' && document.review_note && (
        <p>
          <span className="font-semibold">{t('documents.noteLabel')}: </span>
          {document.review_note}
        </p>
      )}
      {canRemove && (
        <RemoveDocument
          locale={locale}
          documentId={document.id}
          labels={{
            remove: t('documents.remove'),
            removeNamed: t('documents.removeLabel', { kind, date: uploaded }),
            confirm: t('documents.confirmRemove'),
            confirmYes: t('documents.confirmYes'),
            keep: t('documents.keep'),
            working: t('form.working'),
          }}
        />
      )}
    </li>
  )
}
