'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { FormFeedback } from '../../../../portal/components/FormFeedback.tsx'
import { SubmitButton } from '../../../../portal/components/SubmitButton.tsx'
import { IDLE } from '../../../../portal/forms.ts'
import { removeDocument } from './actions.ts'

interface Props {
  readonly locale: string
  readonly documentId: string
  readonly labels: {
    readonly remove: string
    /** Names the document, so a screen reader hears which one each button removes. */
    readonly removeNamed: string
    readonly confirm: string
    readonly confirmYes: string
    readonly keep: string
    readonly working: string
  }
}

/**
 * Removal deletes the document and its file for good, so it takes two steps: Remove, then a
 * question with "Yes, remove" and "Keep it". Focus moves to the question and back, so a
 * keyboard or screen-reader user is never left on a control that has gone.
 */
export function RemoveDocument({ locale, documentId, labels }: Props) {
  const [state, action] = useActionState(removeDocument, IDLE)
  const [isConfirming, setIsConfirming] = useState(false)
  const questionRef = useRef<HTMLParagraphElement>(null)
  const removeRef = useRef<HTMLButtonElement>(null)
  const hasAsked = useRef(false)

  useEffect(() => {
    if (isConfirming) {
      hasAsked.current = true
      questionRef.current?.focus()
    } else if (hasAsked.current) {
      removeRef.current?.focus()
    }
  }, [isConfirming])

  return (
    <form action={action} className="grid gap-2">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="documentId" value={documentId} />
      <FormFeedback state={state} />
      {isConfirming ? (
        <div className="grid gap-2">
          <p ref={questionRef} tabIndex={-1} className="font-semibold">
            {labels.confirm}
          </p>
          <div className="actions">
            <SubmitButton workingLabel={labels.working} ariaLabel={labels.removeNamed}>
              {labels.confirmYes}
            </SubmitButton>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setIsConfirming(false)}
            >
              {labels.keep}
            </button>
          </div>
        </div>
      ) : (
        <div>
          <button
            ref={removeRef}
            type="button"
            className="btn btn-secondary"
            aria-label={labels.removeNamed}
            onClick={() => setIsConfirming(true)}
          >
            {labels.remove}
          </button>
        </div>
      )}
    </form>
  )
}
