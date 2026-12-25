'use client'

import { useTranslations } from 'next-intl'
import { Field } from '../../components/Field.tsx'
import { FormFeedback } from '../../components/FormFeedback.tsx'
import { SubmitButton } from '../../components/SubmitButton.tsx'
import { useFormAction } from '../../components/useFormAction.ts'
import { signIn } from './actions.ts'

// The password is never kept after a refusal.
const KEPT_FIELDS = ['email'] as const

type Props = {
  /** Where to go after the authenticator step; already checked by safeNextPath. */
  readonly next: string
}

export function SignInForm({ next }: Props) {
  const [state, formAction] = useFormAction(signIn, KEPT_FIELDS)
  const t = useTranslations('admin.signIn')
  return (
    <form action={formAction} className="stack">
      <input type="hidden" name="next" value={next} />
      <Field
        label={t('email')}
        name="email"
        type="email"
        autoComplete="username"
        inputMode="email"
        spellCheck={false}
        dir="ltr"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <Field
        label={t('password')}
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={state.fieldErrors?.password}
      />
      <FormFeedback state={state} />
      <div className="actions">
        <SubmitButton>{t('submit')}</SubmitButton>
      </div>
      <p className="muted">{t('nextStep')}</p>
    </form>
  )
}
