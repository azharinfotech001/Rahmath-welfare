'use client'

import { useActionState, useId, useMemo, useState, type FormEvent } from 'react'
import { FormFeedback } from '../../../../portal/components/FormFeedback.tsx'
import { SubmitButton } from '../../../../portal/components/SubmitButton.tsx'
import { IDLE, type FormState } from '../../../../portal/forms.ts'
import { MAX_DOCUMENT_BYTES } from '../../../../portal/upload.ts'
import { uploadDocument } from './actions.ts'

export interface UploadLabels {
  readonly kindLabel: string
  readonly kinds: ReadonlyArray<readonly [string, string]>
  readonly fileLabel: string
  readonly fileHint: string
  readonly upload: string
  readonly working: string
  readonly tooLarge: string
}

interface Props {
  readonly locale: string
  readonly labels: UploadLabels
}

/** The server checks the file again whatever `accept` lets the phone offer. */
export function UploadForm({ locale, labels }: Props) {
  const [state, action] = useActionState(uploadDocument, IDLE)
  const [tooLarge, setTooLarge] = useState(false)
  const kindId = useId()
  const fileId = useId()

  // A file over the server's body limit would never reach the action, so the browser says so
  // first. The server still checks every file it receives.
  function checkSize(event: FormEvent<HTMLFormElement>) {
    const file = new FormData(event.currentTarget).get('file')
    const isTooLarge = file instanceof File && file.size > MAX_DOCUMENT_BYTES
    setTooLarge(isTooLarge)
    if (isTooLarge) {
      event.preventDefault()
    }
  }

  // Memoised: FormFeedback moves focus whenever the state it is given changes.
  const shown: FormState = useMemo(
    () => (tooLarge ? { status: 'error', message: labels.tooLarge } : state),
    [tooLarge, labels.tooLarge, state],
  )
  return (
    <form action={action} onSubmit={checkSize} className="grid max-w-xl gap-5">
      <input type="hidden" name="locale" value={locale} />
      <FormFeedback state={shown} />
      <div className="field">
        <label htmlFor={kindId} className="field-label">
          {labels.kindLabel}
        </label>
        {/* Keyed on the kept value: React resets the form after each submission. */}
        <select
          key={state.values?.kind ?? 'identity_proof'}
          id={kindId}
          name="kind"
          defaultValue={state.values?.kind ?? 'identity_proof'}
          className="control"
        >
          {labels.kinds.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={fileId} className="field-label">
          {labels.fileLabel}
        </label>
        <p id={`${fileId}-hint`} className="field-hint">
          {labels.fileHint}
        </p>
        <input
          id={fileId}
          name="file"
          type="file"
          aria-required="true"
          accept="image/jpeg,image/png,application/pdf"
          aria-describedby={`${fileId}-hint`}
          className="control"
        />
      </div>
      <div className="actions">
        <SubmitButton workingLabel={labels.working}>{labels.upload}</SubmitButton>
      </div>
    </form>
  )
}
