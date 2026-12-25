'use client'

import { useTranslations } from 'next-intl'
import { Field } from '../../../../components/Field.tsx'
import { FormFeedback } from '../../../../components/FormFeedback.tsx'
import { SubmitButton } from '../../../../components/SubmitButton.tsx'
import { useFormAction } from '../../../../components/useFormAction.ts'
import { reviewDocument } from '../actions.ts'

type Props = {
  readonly applicationId: string
  readonly documentId: string
  /** The id of the document's heading, so each form is named for its document. */
  readonly labelledBy: string
}

const KEPT_FIELDS: readonly string[] = ['note']
const MAX_NOTE_LENGTH = 1000

/**
 * Verify or reject one document. The note is needed only to reject, and the applicant reads
 * it; the server checks that, so the field is not marked required in the browser.
 */
export function DocumentReview({ applicationId, documentId, labelledBy }: Props) {
  const [state, formAction] = useFormAction(reviewDocument, KEPT_FIELDS)
  const t = useTranslations('admin.membership')
  return (
    <form action={formAction} className="stack" aria-labelledby={labelledBy}>
      <input type="hidden" name="applicationId" value={applicationId} />
      <input type="hidden" name="documentId" value={documentId} />
      <Field
        label={t('documentNote')}
        name="note"
        hint={t('documentNoteHint')}
        error={state.fieldErrors?.note}
        render={(control) => (
          <textarea
            {...control}
            defaultValue={state.values?.note}
            rows={2}
            maxLength={MAX_NOTE_LENGTH}
          />
        )}
      />
      <FormFeedback state={state} />
      <div className="actions">
        <SubmitButton name="decision" value="verified">
          {t('verifyDocument')}
        </SubmitButton>
        <SubmitButton name="decision" value="rejected" variant="secondary">
          {t('rejectDocument')}
        </SubmitButton>
      </div>
    </form>
  )
}
