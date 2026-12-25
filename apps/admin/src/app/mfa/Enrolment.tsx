'use client'

import { useTranslations } from 'next-intl'
import { useActionState, useEffect, useRef } from 'react'
import { FormFeedback } from '../../components/FormFeedback.tsx'
import { SubmitButton } from '../../components/SubmitButton.tsx'
import { failure, IDLE } from '../../forms/state.ts'
import { confirmEnrolment, startEnrolment } from './actions.ts'
import { CodeField } from './CodeField.tsx'
import { ENROL_IDLE, groupSecret } from './state.ts'

type Props = {
  readonly next: string
}

const QR_SIZE = 192

/** Set-up in two steps: create the factor and show its QR code, then confirm it with a first code. */
export function Enrolment({ next }: Props) {
  const [enrolment, startAction] = useActionState(startEnrolment, ENROL_IDLE)
  const [state, confirmAction] = useActionState(confirmEnrolment, IDLE)
  const t = useTranslations('admin.mfa')
  const scanHeading = useRef<HTMLParagraphElement>(null)

  // The start button disappears with the QR code; move focus to the new step's first line.
  useEffect(() => {
    if (enrolment.status === 'ready') {
      scanHeading.current?.focus()
    }
  }, [enrolment.status])

  if (enrolment.status !== 'ready') {
    return (
      <form action={startAction} className="stack">
        {enrolment.status === 'error' ? (
          <FormFeedback state={failure(enrolment.messageKey)} />
        ) : null}
        <div className="actions">
          <SubmitButton>{t('startEnrolment')}</SubmitButton>
        </div>
      </form>
    )
  }

  return (
    <div className="stack">
      <p ref={scanHeading} tabIndex={-1}>
        {t('scanQr')}
      </p>
      {/* A data: SVG from Supabase Auth, checked by isSvgDataUrl; next/image adds nothing here. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={enrolment.qrCode}
        alt={t('qrAlt')}
        width={QR_SIZE}
        height={QR_SIZE}
        className="qr-code"
      />
      <p>{t('manualKey')}</p>
      <p className="secret-key" dir="ltr">
        <code>{groupSecret(enrolment.secret)}</code>
      </p>
      <form action={confirmAction} className="stack">
        <input type="hidden" name="factorId" value={enrolment.factorId} />
        <input type="hidden" name="next" value={next} />
        <CodeField error={state.fieldErrors?.code} />
        <FormFeedback state={state} />
        <div className="actions">
          <SubmitButton>{t('confirm')}</SubmitButton>
        </div>
      </form>
    </div>
  )
}
