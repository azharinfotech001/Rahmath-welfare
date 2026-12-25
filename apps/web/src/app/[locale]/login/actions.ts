'use server'

import { indianMobileSchema, memberOtpSchema } from '@rahmath/shared/validation'
import { redirect } from 'next/navigation'
import { otpErrorKey } from '../../../portal/errors.ts'
import { formLocale } from '../../../portal/forms.ts'
import { allowPortalAction, LIMIT_MESSAGE_KEYS } from '../../../portal/limits.ts'
import { logServerError } from '../../../portal/log.ts'
import { portalPath } from '../../../portal/paths.ts'
import { createClient } from '../../../portal/supabase.ts'
import { translator } from '../../../portal/translate.ts'
import { LOGIN_START, type LoginState } from './state.ts'

const VISIBLE_DIGITS = 4
/** The phone field's maxLength; anything longer is not kept. */
const MAX_PHONE_INPUT = 32

/** "+91 •••••• 3210": enough for the member to recognise their number on a shared screen. */
function maskPhone(phone: string): string {
  return `+91 •••••• ${phone.slice(-VISIBLE_DIGITS)}`
}

/**
 * Signing in and registering are the same step: a code sent by SMS (spec: mobile OTP). The
 * session lands in httpOnly cookies; no token ever reaches the browser's scripts. Codes are
 * never logged or stored by this app (spec: never store OTPs).
 */
export async function loginAction(_state: LoginState, formData: FormData): Promise<LoginState> {
  const locale = formLocale(formData)
  const t = await translator(locale)
  const intent = formData.get('intent')
  if (intent === 'change') {
    return LOGIN_START
  }
  if (intent === 'verify') {
    return verifyCode(formData, t, locale)
  }
  const raw = formData.get('phone')
  // After any refusal the number is shown again, so the member only corrects it or retries.
  const values = { phone: typeof raw === 'string' ? raw.slice(0, MAX_PHONE_INPUT) : undefined }
  const phone = indianMobileSchema.safeParse(raw)
  if (!phone.success) {
    return {
      status: 'error',
      step: 'phone',
      message: t('portal.form.fixErrors'),
      fieldErrors: { phone: t('validation.mobile.invalid') },
      values,
    }
  }
  // Our own limits first: Supabase Auth sees every request from this server's one address.
  const allowed = await allowPortalAction('send_code', phone.data)
  if (allowed !== 'allowed') {
    return { status: 'error', step: 'phone', message: t(LIMIT_MESSAGE_KEYS[allowed]), values }
  }
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithOtp({
    phone: phone.data,
    options: { shouldCreateUser: true, channel: 'sms' },
  })
  if (error) {
    logServerError('send sign-in code', error)
    return { status: 'error', step: 'phone', message: t(otpErrorKey(error)), values }
  }
  return {
    status: 'success',
    step: 'code',
    phone: phone.data,
    message: t('portal.login.codeSent', { phone: maskPhone(phone.data) }),
  }
}

async function verifyCode(
  formData: FormData,
  t: Awaited<ReturnType<typeof translator>>,
  locale: ReturnType<typeof formLocale>,
): Promise<LoginState> {
  const phone = indianMobileSchema.safeParse(formData.get('phone'))
  if (!phone.success) {
    return LOGIN_START
  }
  const code = memberOtpSchema.safeParse(formData.get('code'))
  if (!code.success) {
    return {
      status: 'error',
      step: 'code',
      phone: phone.data,
      message: t('portal.form.fixErrors'),
      fieldErrors: { code: t('validation.membership.otp') },
    }
  }
  const allowed = await allowPortalAction('check_code', phone.data)
  if (allowed !== 'allowed') {
    return {
      status: 'error',
      step: 'code',
      phone: phone.data,
      message: t(LIMIT_MESSAGE_KEYS[allowed]),
    }
  }
  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({
    phone: phone.data,
    token: code.data,
    type: 'sms',
  })
  if (error) {
    logServerError('check sign-in code', error)
    return { status: 'error', step: 'code', phone: phone.data, message: t(otpErrorKey(error)) }
  }
  redirect(portalPath(locale, 'home'))
}
