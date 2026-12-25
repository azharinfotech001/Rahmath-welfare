'use server'

import { redirect } from 'next/navigation'
import { EDITABLE_STATUSES, loadApplication, requireMember } from '../../../../portal/data.ts'
import { portalFailure } from '../../../../portal/errors.ts'
import {
  consentFromForm,
  formLocale,
  fromFailure,
  type FormState,
} from '../../../../portal/forms.ts'
import { logServerError } from '../../../../portal/log.ts'
import { portalPath } from '../../../../portal/paths.ts'
import { translator } from '../../../../portal/translate.ts'

/**
 * Sends the application. The database records consent to the declaration version the page
 * showed (draft until the lawyer approves it, L7), in the language it was read in, refuses a
 * version that has changed since, issues the reference, and refuses if no identity document is
 * uploaded or an upload did not finish.
 */
export async function submitApplication(_state: FormState, formData: FormData): Promise<FormState> {
  const locale = formLocale(formData)
  const t = await translator(locale)
  if (formData.get('agree') !== 'yes') {
    return {
      status: 'error',
      message: t('portal.form.fixErrors'),
      fieldErrors: { agree: t('portal.errors.consentRequired') },
    }
  }
  const consent = consentFromForm(formData)
  if (!consent) {
    return { status: 'error', message: t('portal.errors.consentChanged') }
  }
  const member = await requireMember(locale)
  const application = await loadApplication(member)
  if (!application || !EDITABLE_STATUSES.has(application.status)) {
    return { status: 'error', message: t('portal.errors.applicationLocked') }
  }
  const { error } = await member.supabase.rpc('submit_membership_application', {
    application_id: application.id,
    consent_version: consent.version,
    consent_locale: consent.locale,
  })
  if (error) {
    const failure = portalFailure(error)
    if (failure.messageKey === 'portal.errors.unexpected') {
      logServerError('submit application', error)
    }
    return fromFailure(failure, t)
  }
  redirect(`${portalPath(locale, 'home')}?sent=1`)
}
