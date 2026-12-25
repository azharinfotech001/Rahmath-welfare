'use server'

import { indiaToday } from '@rahmath/shared/dates'
import { applicationDetailsSchema } from '@rahmath/shared/validation'
import { redirect } from 'next/navigation'
import { requireMember } from '../../../../portal/data.ts'
import { portalFailure } from '../../../../portal/errors.ts'
import {
  formLocale,
  fromFailure,
  fromValidationError,
  readForm,
  type FormState,
} from '../../../../portal/forms.ts'
import { allowPortalAction, LIMIT_MESSAGE_KEYS } from '../../../../portal/limits.ts'
import { logServerError } from '../../../../portal/log.ts'
import { portalPath } from '../../../../portal/paths.ts'
import { translator } from '../../../../portal/translate.ts'

const FIELDS = [
  'fullName',
  'dateOfBirth',
  'addressLine',
  'district',
  'pinCode',
  'occupation',
  'email',
] as const

/**
 * Saves the applicant's details as a draft, or updates the open application. The database
 * function checks everything again, tidies spaces, and sends reviewed documents back for
 * review if the name or date of birth changes.
 */
export async function saveDetails(_state: FormState, formData: FormData): Promise<FormState> {
  const locale = formLocale(formData)
  const t = await translator(locale)
  const values = readForm(formData, FIELDS)
  const parsed = applicationDetailsSchema(indiaToday()).safeParse(values)
  if (!parsed.success) {
    return fromValidationError(parsed.error, t, values)
  }
  const member = await requireMember(locale)
  const allowed = await allowPortalAction('save', member.userId)
  if (allowed !== 'allowed') {
    return fromFailure({ messageKey: LIMIT_MESSAGE_KEYS[allowed] }, t, values)
  }
  const details = parsed.data
  const { error } = await member.supabase.rpc('save_membership_application', {
    full_name: details.fullName,
    date_of_birth: details.dateOfBirth,
    address_line: details.addressLine,
    district: details.district,
    pin_code: details.pinCode,
    occupation: details.occupation,
    // The database stores an empty address as no address.
    email: details.email ?? '',
  })
  if (error) {
    const failure = portalFailure(error)
    if (failure.messageKey === 'portal.errors.unexpected') {
      logServerError('save application', error)
    }
    return fromFailure(failure, t, values)
  }
  redirect(portalPath(locale, 'documents'))
}
