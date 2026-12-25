'use client'

import { useActionState } from 'react'
import { FormFeedback } from '../../../../portal/components/FormFeedback.tsx'
import { SubmitButton } from '../../../../portal/components/SubmitButton.tsx'
import { IDLE } from '../../../../portal/forms.ts'
import { removeDocument } from './actions.ts'

interface Props {
  readonly locale: string
  readonly documentId: string
  readonly label: string
  /** Names the document, so a screen reader hears which one each button removes. */
  readonly ariaLabel: string
  readonly working: string
}

export function RemoveDocument({ locale, documentId, label, ariaLabel, working }: Props) {
  const [state, action] = useActionState(removeDocument, IDLE)
  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="documentId" value={documentId} />
      <FormFeedback state={state} />
      <div>
        <SubmitButton variant="secondary" workingLabel={working} ariaLabel={ariaLabel}>
          {label}
        </SubmitButton>
      </div>
    </form>
  )
}
