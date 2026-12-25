'use client'

import type { ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

interface Props {
  readonly children: ReactNode
  /** Shown while the form is being sent, so a second tap cannot send it twice. */
  readonly workingLabel: string
  readonly variant?: 'primary' | 'secondary'
  readonly name?: string
  readonly value?: string
  readonly ariaLabel?: string
}

export function SubmitButton({
  children,
  workingLabel,
  variant = 'primary',
  name,
  value,
  ariaLabel,
}: Props) {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      aria-disabled={pending}
      aria-label={pending ? undefined : ariaLabel}
      className={`btn btn-${variant}`}
    >
      {pending ? workingLabel : children}
    </button>
  )
}
