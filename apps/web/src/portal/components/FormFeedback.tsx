'use client'

import type { FormState } from '../forms.ts'

interface Props {
  readonly state: FormState
}

/**
 * The outcome of the last submission. Both live regions stay in the page, empty until there is
 * a message, because screen readers announce changes to a region they already know about.
 * Errors use role="alert"; successes role="status". Meaning never rests on colour alone.
 */
export function FormFeedback({ state }: Props) {
  const message = state.status !== 'idle' ? state.message : undefined
  const isError = state.status === 'error'
  return (
    <>
      <div role="alert" className={message && isError ? 'feedback feedback-error' : undefined}>
        {isError ? message : null}
      </div>
      <div role="status" className={message && !isError ? 'feedback' : undefined}>
        {isError ? null : message}
      </div>
    </>
  )
}
