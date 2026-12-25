'use client'

import { useTranslations } from 'next-intl'
import { Field } from '../../../../components/Field.tsx'
import { FormFeedback } from '../../../../components/FormFeedback.tsx'
import { SubmitButton } from '../../../../components/SubmitButton.tsx'
import { useFormAction } from '../../../../components/useFormAction.ts'
import { inviteStaff } from './actions.ts'

const MAX_NAME_LENGTH = 120
const KEPT_FIELDS = ['email', 'fullName', 'designation'] as const

export function InviteForm() {
  const [state, formAction] = useFormAction(inviteStaff, KEPT_FIELDS)
  const t = useTranslations('admin.invite')
  return (
    <form action={formAction} className="stack">
      <Field
        label={t('email')}
        name="email"
        type="email"
        autoComplete="off"
        inputMode="email"
        spellCheck={false}
        dir="ltr"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <Field
        label={t('fullName')}
        name="fullName"
        autoComplete="off"
        maxLength={MAX_NAME_LENGTH}
        required
        defaultValue={state.values?.fullName}
        error={state.fieldErrors?.fullName}
      />
      <Field
        label={t('designation')}
        name="designation"
        autoComplete="off"
        maxLength={MAX_NAME_LENGTH}
        defaultValue={state.values?.designation}
        error={state.fieldErrors?.designation}
      />
      <FormFeedback state={state} />
      <div className="actions">
        <SubmitButton>{t('submit')}</SubmitButton>
      </div>
    </form>
  )
}
