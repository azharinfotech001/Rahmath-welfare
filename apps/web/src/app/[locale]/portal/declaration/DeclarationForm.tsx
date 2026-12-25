'use client'

import { useActionState, useId } from 'react'
import { Link } from '../../../../i18n/navigation.ts'
import { FormFeedback } from '../../../../portal/components/FormFeedback.tsx'
import { SubmitButton } from '../../../../portal/components/SubmitButton.tsx'
import { IDLE } from '../../../../portal/forms.ts'
import { PORTAL_ROUTES } from '../../../../portal/paths.ts'
import { submitApplication } from './actions.ts'

interface Props {
  readonly locale: string
  /** The declaration version this page shows; the database refuses it once it has changed. */
  readonly consentVersion: string
  readonly labels: {
    readonly agree: string
    readonly submit: string
    readonly working: string
    readonly fixDetails: string
  }
}

export function DeclarationForm({ locale, consentVersion, labels }: Props) {
  const [state, action] = useActionState(submitApplication, IDLE)
  const agreeId = useId()
  const error = state.fieldErrors?.agree
  // Sending can also be refused for a detail entered earlier (an applicant under 18, say).
  const detailErrors = Object.entries(state.fieldErrors ?? {}).filter(
    ([field]) => field !== 'agree',
  )
  return (
    <form action={action} className="grid max-w-xl gap-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="consentVersion" value={consentVersion} />
      <FormFeedback state={state} />
      {detailErrors.length > 0 && (
        <div className="grid gap-2">
          <ul className="field-error grid gap-1">
            {detailErrors.map(([field, message]) => (
              <li key={field}>{message}</li>
            ))}
          </ul>
          <p>
            <Link href={PORTAL_ROUTES.application}>{labels.fixDetails}</Link>
          </p>
        </div>
      )}
      {error && (
        <p id={`${agreeId}-error`} className="field-error">
          {error}
        </p>
      )}
      <div className="flex items-start gap-3">
        <input
          id={agreeId}
          name="agree"
          type="checkbox"
          value="yes"
          aria-required="true"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${agreeId}-error` : undefined}
          className="mt-1 size-6 shrink-0"
        />
        <label htmlFor={agreeId} className="font-semibold">
          {labels.agree}
        </label>
      </div>
      <div className="actions">
        <SubmitButton workingLabel={labels.working}>{labels.submit}</SubmitButton>
      </div>
    </form>
  )
}
