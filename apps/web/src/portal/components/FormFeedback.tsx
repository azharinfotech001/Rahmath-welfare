'use client'

import { useEffect, useRef } from 'react'
import type { FormState } from '../forms.ts'

interface Props {
  readonly state: FormState
}

/**
 * The outcome of the last submission. Both live regions stay in the page, empty until there is
 * a message, because screen readers announce changes to a region they already know about.
 * Errors use role="alert"; successes role="status". Meaning never rests on colour alone.
 *
 * After each result, focus goes where the member must act next, which matters on a small phone
 * where the message may be off screen: after a refusal, the first field marked invalid, or the
 * message itself; after a success, a field marked `data-focus-after-success`, if the form has
 * one (the sign-in code, once it has been sent).
 */
export function FormFeedback({ state }: Props) {
  const alertRef = useRef<HTMLDivElement>(null)
  const message = state.status !== 'idle' ? state.message : undefined
  const isError = state.status === 'error'

  useEffect(() => {
    if (state.status === 'idle') {
      return
    }
    const alert = alertRef.current
    const form = alert?.closest('form')
    const target =
      state.status === 'error'
        ? (form?.querySelector<HTMLElement>('[aria-invalid="true"]') ?? alert)
        : form?.querySelector<HTMLElement>('[data-focus-after-success]')
    target?.focus()
  }, [state])

  return (
    <>
      <div
        ref={alertRef}
        role="alert"
        tabIndex={-1}
        className={message && isError ? 'feedback feedback-error' : undefined}
      >
        {isError ? message : null}
      </div>
      <div role="status" className={message && !isError ? 'feedback' : undefined}>
        {isError ? null : message}
      </div>
    </>
  )
}
