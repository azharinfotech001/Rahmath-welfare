'use client'

import { useTranslations } from 'next-intl'
import { useActionState } from 'react'
import { Field } from '../../components/Field.tsx'
import { FormFeedback } from '../../components/FormFeedback.tsx'
import { SubmitButton } from '../../components/SubmitButton.tsx'
import { IDLE } from '../../forms/state.ts'
import { setPassword } from './actions.ts'

const MIN_PASSWORD_LENGTH = 12

export function SetPasswordForm() {
  const [state, formAction] = useActionState(setPassword, IDLE)
  const t = useTranslations('admin.setPassword')
  return (
    <form action={formAction} className="stack">
      <Field
        label={t('password')}
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={MIN_PASSWORD_LENGTH}
        required
        error={state.fieldErrors?.password}
      />
      <Field
        label={t('confirmation')}
        name="confirmation"
        type="password"
        autoComplete="new-password"
        minLength={MIN_PASSWORD_LENGTH}
        required
        error={state.fieldErrors?.confirmation}
      />
      <FormFeedback state={state} />
      <div className="actions">
        <SubmitButton>{t('submit')}</SubmitButton>
      </div>
    </form>
  )
}
