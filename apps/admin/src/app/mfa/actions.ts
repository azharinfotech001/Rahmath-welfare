'use server'

import { STAFF_MESSAGE_KEYS, totpCodeSchema } from '@rahmath/shared/validation'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { MFA_PATH, safeNextPath } from '../../auth/access.ts'
import { authErrorKey } from '../../auth/errors.ts'
import { authErrorState } from '../../forms/server.ts'
import { failure, fromValidationError, readForm, type FormState } from '../../forms/state.ts'
import { logServerError } from '../../log.ts'
import { createClient } from '../../supabase/server.ts'
import { isSvgDataUrl, type EnrolState } from './state.ts'

const ISSUER = 'Rahmath Welfare Society'
const FACTOR_NAME = 'Authenticator app'
const UNEXPECTED = 'admin.errors.unexpected'

const codeSchema = z.object({ code: totpCodeSchema })
const confirmSchema = z.object({
  factorId: z.uuid({ error: STAFF_MESSAGE_KEYS.invalidRequest }),
  code: totpCodeSchema,
})

/**
 * Starts authenticator set-up for a password-only session with no verified factor. An earlier
 * unfinished set-up is removed first. Supabase Auth itself refuses a new factor at aal1 once a
 * verified one exists, so a stolen password cannot add a second phone.
 */
export async function startEnrolment(): Promise<EnrolState> {
  const supabase = await createClient()
  const listed = await supabase.auth.mfa.listFactors()
  if (listed.error) {
    logServerError('mfa list factors', listed.error)
    return { status: 'error', messageKey: UNEXPECTED }
  }
  if (listed.data.totp.length > 0) {
    redirect(MFA_PATH)
  }
  for (const factor of listed.data.all.filter((item) => item.status === 'unverified')) {
    const removed = await supabase.auth.mfa.unenroll({ factorId: factor.id })
    if (removed.error) {
      logServerError('mfa remove unfinished factor', removed.error)
      return { status: 'error', messageKey: UNEXPECTED }
    }
  }
  const enrolled = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    friendlyName: FACTOR_NAME,
    issuer: ISSUER,
  })
  if (enrolled.error) {
    const messageKey = authErrorKey(enrolled.error)
    if (messageKey === UNEXPECTED) {
      logServerError('mfa enrol', enrolled.error)
    }
    return { status: 'error', messageKey }
  }
  if (!isSvgDataUrl(enrolled.data.totp.qr_code)) {
    logServerError('mfa enrol', { message: 'QR code is not an SVG data URL' })
    return { status: 'error', messageKey: UNEXPECTED }
  }
  return {
    status: 'ready',
    factorId: enrolled.data.id,
    qrCode: enrolled.data.totp.qr_code,
    secret: enrolled.data.totp.secret,
  }
}

/** The first code from the new factor. Success verifies the factor and raises the session to aal2. */
export async function confirmEnrolment(_state: FormState, formData: FormData): Promise<FormState> {
  const fields = readForm(formData, ['factorId', 'code', 'next'])
  const parsed = confirmSchema.safeParse(fields)
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  const supabase = await createClient()
  const { error } = await supabase.auth.mfa.challengeAndVerify(parsed.data)
  if (error) {
    return authErrorState('mfa confirm enrolment', error)
  }
  redirect(safeNextPath(fields.next))
}

/** The code at every later sign-in, checked against the person's own verified factor. */
export async function verifyCode(_state: FormState, formData: FormData): Promise<FormState> {
  const fields = readForm(formData, ['code', 'next'])
  const parsed = codeSchema.safeParse(fields)
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  const supabase = await createClient()
  const listed = await supabase.auth.mfa.listFactors()
  if (listed.error) {
    logServerError('mfa list factors', listed.error)
    return failure(UNEXPECTED)
  }
  const [factor] = listed.data.totp
  if (!factor) {
    redirect(MFA_PATH)
  }
  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: factor.id,
    code: parsed.data.code,
  })
  if (error) {
    return authErrorState('mfa verify', error)
  }
  redirect(safeNextPath(fields.next))
}
