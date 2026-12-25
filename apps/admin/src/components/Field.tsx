'use client'

import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { useMessage } from './useMessage.ts'

type Props = {
  readonly label: string
  readonly name: string
  readonly hint?: string
  /** A message key from the last submission, for this field. */
  readonly error?: string | undefined
  /** Renders a select or textarea instead of an input; it receives the same accessibility props. */
  readonly render?: (control: ControlProps) => ReactNode
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'name'>

export type ControlProps = {
  readonly id: string
  readonly name: string
  readonly 'aria-invalid'?: true
  readonly 'aria-describedby'?: string
  readonly className: string
}

/** A labelled form control with its hint and error, linked for screen readers. */
export function Field({ label, name, hint, error, render, ...inputProps }: Props) {
  const message = useMessage()
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ')
  const control: ControlProps = {
    id,
    name,
    className: 'control',
    ...(error ? { 'aria-invalid': true as const } : {}),
    ...(describedBy ? { 'aria-describedby': describedBy } : {}),
  }
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      {hint ? (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      ) : null}
      {render ? render(control) : <input {...inputProps} {...control} />}
      {error ? (
        <p id={errorId} className="field-error">
          {message(error)}
        </p>
      ) : null}
    </div>
  )
}
