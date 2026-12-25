'use client'

import { useTranslations } from 'next-intl'
import type { ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

type Props = {
  readonly children: ReactNode
  readonly variant?: 'primary' | 'secondary'
  /** For a form with two outcomes, such as approve and reject. */
  readonly name?: string
  readonly value?: string
}

/** Disabled while its form is being submitted, so a double click cannot submit twice. */
export function SubmitButton({ children, variant = 'primary', name, value }: Props) {
  const { pending } = useFormStatus()
  const t = useTranslations('admin.form')
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      aria-disabled={pending}
      className={`btn btn-${variant}`}
    >
      {pending ? t('working') : children}
    </button>
  )
}
