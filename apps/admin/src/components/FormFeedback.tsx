'use client'

import type { FormState } from '../forms/state.ts'
import { useMessage } from './useMessage.ts'

type Props = {
  readonly state: FormState
}

/**
 * The outcome of the last submission. Errors use role="alert" so screen readers announce them
 * at once; successes use role="status". Both regions stay in the page, empty until there is a
 * message, because screen readers announce changes to a live region they already know about,
 * not one that appears with its text. Meaning never depends on colour alone: each message is
 * text, with a heavier border for errors.
 */
export function FormFeedback({ state }: Props) {
  const message = useMessage()
  const shown = state.status !== 'idle' && state.messageKey ? state.messageKey : null
  const isError = state.status === 'error'
  const content = shown ? (
    <>
      <p>{message(shown, state.messageValues)}</p>
      {/* Database refusals are written in English (docs/OPEN-QUESTIONS.md). */}
      {state.detail ? (
        <p className="feedback-detail" lang="en" dir="ltr">
          {state.detail}
        </p>
      ) : null}
    </>
  ) : null
  return (
    <>
      <div role="alert" className={shown && isError ? 'feedback feedback-error' : undefined}>
        {isError ? content : null}
      </div>
      <div role="status" className={shown && !isError ? 'feedback' : undefined}>
        {isError ? null : content}
      </div>
    </>
  )
}
