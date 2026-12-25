/**
 * Turns errors from Supabase into what a staff member may be shown. Permission errors say only
 * "not allowed"; business-rule refusals (P0001, written for staff in the database functions)
 * are shown as written; anything else is "something went wrong", with details logged on the
 * server, never sent to the browser.
 */
export interface DatabaseErrorLike {
  readonly code?: string | undefined
  readonly message?: string | undefined
}

export type DatabaseFailure =
  | { readonly kind: 'forbidden' }
  | { readonly kind: 'refused'; readonly detail: string }
  | { readonly kind: 'unexpected' }

const INSUFFICIENT_PRIVILEGE = '42501'
const RAISED_EXCEPTION = 'P0001'
const MAX_DETAIL_LENGTH = 300

export function classifyDatabaseError(
  error: DatabaseErrorLike | null | undefined,
): DatabaseFailure {
  if (error?.code === INSUFFICIENT_PRIVILEGE) {
    return { kind: 'forbidden' }
  }
  if (error?.code === RAISED_EXCEPTION && error.message) {
    return { kind: 'refused', detail: error.message.slice(0, MAX_DETAIL_LENGTH) }
  }
  return { kind: 'unexpected' }
}

const AUTH_ERROR_KEYS: Readonly<Record<string, string>> = {
  invalid_credentials: 'admin.errors.invalidCredentials',
  // Same message as a wrong password, so sign-in never reveals whether an account exists.
  email_not_confirmed: 'admin.errors.invalidCredentials',
  mfa_verification_failed: 'admin.errors.invalidCode',
  mfa_challenge_expired: 'admin.errors.invalidCode',
  over_request_rate_limit: 'admin.errors.rateLimited',
  over_email_send_rate_limit: 'admin.errors.rateLimited',
  email_exists: 'admin.errors.emailExists',
  user_already_exists: 'admin.errors.emailExists',
  weak_password: 'validation.staff.passwordWeak',
  same_password: 'admin.errors.samePassword',
  otp_expired: 'admin.errors.linkExpired',
}

/** The message key for a Supabase Auth error code. */
export function authErrorKey(error: { readonly code?: string | undefined } | null): string {
  return (error?.code && AUTH_ERROR_KEYS[error.code]) || 'admin.errors.unexpected'
}
