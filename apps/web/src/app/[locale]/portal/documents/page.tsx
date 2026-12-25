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
} from '../../../../portal/data.ts'
import { PORTAL_ROUTES } from '../../../../portal/paths.ts'
import { RemoveDocument } from './RemoveDocument.tsx'
import { UploadForm } from './UploadForm.tsx'

const KINDS = ['identity_proof', 'address_proof', 'photo', 'other'] as const
const BYTES_PER_KB = 1024

export default async function DocumentsPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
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
        <section aria-labelledby="documents-heading" className="grid gap-4">
          <h2 id="documents-heading" className="font-heading text-xl font-bold text-navy">
            {t('documents.listTitle')}
          </h2>
          {documents.length === 0 ? (
            <p>{t('documents.empty')}</p>
          ) : (
            <ul className="grid gap-4">
              {documents.map((document) => {
                const uploaded = format.dateTime(new Date(document.created_at), {
                  dateStyle: 'medium',
                })
                const kind = t(`documents.kind.${document.kind}`)
                return (
                  <li
                    key={document.id}
                    className="grid gap-2 rounded-card border border-line bg-white p-4"
                  >
                    <p className="font-semibold">{kind}</p>
                    <p className="text-small text-slate">
                      {document.mime_type
                        .replace('application/', '')
                        .replace('image/', '')
                        .toUpperCase()}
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
                    {isEditable && (
                      <RemoveDocument
                        locale={locale}
                        documentId={document.id}
                        label={t('documents.remove')}
                        ariaLabel={t('documents.removeLabel', { kind, date: uploaded })}
                        working={t('form.working')}
                      />
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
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
