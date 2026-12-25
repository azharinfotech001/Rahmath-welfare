'use client'

import { useActionState, useId } from 'react'
import { FormFeedback } from '../../../../portal/components/FormFeedback.tsx'
import { SubmitButton } from '../../../../portal/components/SubmitButton.tsx'
import { IDLE } from '../../../../portal/forms.ts'
import { submitApplication } from './actions.ts'

interface Props {
  readonly locale: string
  readonly labels: { readonly agree: string; readonly submit: string; readonly working: string }
}

export function DeclarationForm({ locale, labels }: Props) {
  const [state, action] = useActionState(submitApplication, IDLE)
  const agreeId = useId()
  const error = state.fieldErrors?.agree
  return (
    <form action={action} className="grid max-w-xl gap-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <FormFeedback state={state} />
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
