'use client'

import { FormFeedback } from './FormFeedback.tsx'
import { SubmitButton } from './SubmitButton.tsx'
import { useFormAction, type FormAction } from './useFormAction.ts'

type Props = {
  readonly action: FormAction
  /** Values the action needs that the person does not type, such as the application's id. */
  readonly hidden: Readonly<Record<string, string>>
  readonly submitLabel: string
  readonly labelledBy?: string
}

const NO_FIELDS: readonly string[] = []

/** One button that runs an action needing no typed input, with the outcome shown below it. */
export function ActionForm({ action, hidden, submitLabel, labelledBy }: Props) {
  const [state, formAction] = useFormAction(action, NO_FIELDS)
  return (
    <form action={formAction} className="stack" aria-labelledby={labelledBy}>
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <FormFeedback state={state} />
      <div className="actions">
        <SubmitButton>{submitLabel}</SubmitButton>
      </div>
    </form>
  )
}
