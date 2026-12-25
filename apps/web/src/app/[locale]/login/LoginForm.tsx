'use client'

import { useActionState } from 'react'
import { FormFeedback } from '../../../portal/components/FormFeedback.tsx'
import { SubmitButton } from '../../../portal/components/SubmitButton.tsx'
import { TextField } from '../../../portal/components/TextField.tsx'
import { loginAction } from './actions.ts'
import { LOGIN_START } from './state.ts'

export interface LoginLabels {
  readonly mobileLabel: string
  readonly mobileHint: string
  readonly sendCode: string
  readonly codeLabel: string
  readonly verify: string
  readonly changeNumber: string
  readonly neverShare: string
  readonly working: string
}

interface Props {
  readonly locale: string
  readonly labels: LoginLabels
}

/** Step one asks for the mobile number; step two for the code the SMS carried. */
export function LoginForm({ locale, labels }: Props) {
  const [state, action] = useActionState(loginAction, LOGIN_START)
  return (
    <form action={action} className="grid max-w-md gap-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <FormFeedback state={state} />
      {state.step === 'phone' ? (
        <>
          <TextField
            label={labels.mobileLabel}
            hint={labels.mobileHint}
            name="phone"
            type="tel"
            autoComplete="tel-national"
            inputMode="tel"
            dir="ltr"
            maxLength={32}
            required
            defaultValue={state.values?.phone}
            error={state.fieldErrors?.phone}
          />
          <div className="actions">
            <SubmitButton name="intent" value="send" workingLabel={labels.working}>
              {labels.sendCode}
            </SubmitButton>
          </div>
        </>
      ) : (
        <>
          <input type="hidden" name="phone" value={state.phone ?? ''} />
          <TextField
            label={labels.codeLabel}
            hint={labels.neverShare}
            name="code"
            autoComplete="one-time-code"
            inputMode="numeric"
            dir="ltr"
            maxLength={12}
            required
            focusAfterSuccess
            error={state.fieldErrors?.code}
          />
          <div className="actions">
            <SubmitButton name="intent" value="verify" workingLabel={labels.working}>
              {labels.verify}
            </SubmitButton>
            <SubmitButton
              name="intent"
              value="change"
              variant="secondary"
              workingLabel={labels.working}
            >
              {labels.changeNumber}
            </SubmitButton>
          </div>
        </>
      )}
    </form>
  )
}
