'use client'

import { useTranslations } from 'next-intl'
import { useActionState } from 'react'
import { FormFeedback } from '../../../components/FormFeedback.tsx'
import { SubmitButton } from '../../../components/SubmitButton.tsx'
import { IDLE } from '../../../forms/state.ts'
import { acceptInvitation } from './actions.ts'

type Props = {
  readonly tokenHash: string
}

export function ConfirmForm({ tokenHash }: Props) {
  const [state, formAction] = useActionState(acceptInvitation, IDLE)
  const t = useTranslations('admin.confirm')
  return (
    <form action={formAction} className="stack">
      <input type="hidden" name="tokenHash" value={tokenHash} />
      <FormFeedback state={state} />
      <div className="actions">
        <SubmitButton>{t('submit')}</SubmitButton>
      </div>
    </form>
  )
}
