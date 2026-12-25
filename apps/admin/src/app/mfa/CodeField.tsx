'use client'

import { useTranslations } from 'next-intl'
import { Field } from '../../components/Field.tsx'

type Props = {
  readonly error?: string | undefined
}

/** The six-digit code. No pattern: the server also accepts spaces and Arabic-Indic digits. */
export function CodeField({ error }: Props) {
  const t = useTranslations('admin.mfa')
  return (
    <Field
      label={t('code')}
      name="code"
      hint={t('codeHint')}
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={12}
      required
      error={error}
    />
  )
}
