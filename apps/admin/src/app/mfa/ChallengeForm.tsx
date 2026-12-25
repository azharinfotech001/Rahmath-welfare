'use client'

import { useTranslations } from 'next-intl'
import { useActionState } from 'react'
import { FormFeedback } from '../../components/FormFeedback.tsx'
import { SubmitButton } from '../../components/SubmitButton.tsx'
import { IDLE } from '../../forms/state.ts'
import { verifyCode } from './actions.ts'
import { CodeField } from './CodeField.tsx'

type Props = {
  readonly next: string
}

export function ChallengeForm({ next }: Props) {
  const [state, formAction] = useActionState(verifyCode, IDLE)
  const t = useTranslations('admin.mfa')
  return (
    <form action={formAction} className="stack">
      <input type="hidden" name="next" value={next} />
      <CodeField error={state.fieldErrors?.code} />
      <FormFeedback state={state} />
      <div className="actions">
        <SubmitButton>{t('verify')}</SubmitButton>
      </div>
    </form>
  )
}
