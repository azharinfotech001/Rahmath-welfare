/**
 * Turns errors from Supabase into what an applicant may be shown. The database functions
 * refuse in English (staff read those as written); applicants read Urdu, Telugu or English,
 * so each refusal they can meet maps to a translated message key. Anything not listed here is
 * "something went wrong", with details logged on the server and never sent to the browser.
 */
export interface ErrorLike {
  readonly code?: string | undefined
  readonly message?: string | undefined
  readonly status?: number | undefined
}

export interface PortalFailure {
  readonly messageKey: string
  /** The form field the message belongs to, when there is one. */
  readonly field?: string
}

const INSUFFICIENT_PRIVILEGE = '42501'
const RAISED_EXCEPTION = 'P0001'
const UNIQUE_VIOLATION = '23505'
const ONE_OPEN_APPLICATION = 'membership_applications_one_open'
const SERVICE_UNAVAILABLE = 503

const UNEXPECTED: PortalFailure = { messageKey: 'portal.errors.unexpected' }

const field = (messageKey: string, name: string): PortalFailure => ({ messageKey, field: name })
const form = (name: string): PortalFailure => ({ messageKey: `portal.errors.${name}` })

/** Every refusal from supabase/migrations/20261225120000_membership_workflow.sql an applicant can meet. */
export const DATABASE_MESSAGE_KEYS: Readonly<Record<string, PortalFailure>> = {
  'Enter your full name (2 to 120 characters)': field('validation.membership.fullName', 'fullName'),
  'Enter your date of birth': field('validation.membership.dateOfBirth', 'dateOfBirth'),
  'Applicants must be 18 or older': field('validation.membership.adult', 'dateOfBirth'),
  'Enter your address (5 to 300 characters)': field(
    'validation.membership.addressLine',
    'addressLine',
  ),
  'Choose a district in Telangana': field('validation.membership.district', 'district'),
  'Enter a Telangana PIN code (it starts with 50)': field(
    'validation.membership.pinCode',
    'pinCode',
  ),
  'Enter your occupation (2 to 120 characters)': field(
    'validation.membership.occupation',
    'occupation',
  ),
  'Enter a valid email address, or leave it empty': field('validation.membership.email', 'email'),
  'Remove the special characters from your details': form('specialCharacters'),
  'Membership applications are made from an account signed in with a mobile number':
    form('mobileRequired'),
  'You are already a member': form('alreadyMember'),
  'This application is with a membership officer and cannot be changed now':
    form('applicationLocked'),
  'Documents can be changed only while the application is a draft or more information was requested':
    form('applicationLocked'),
  'There is no application of yours with that id': form('notFound'),
  'There is no open application of yours with that id': form('notFound'),
  'There is no removable document of yours with that id': form('notFound'),
  'Only JPEG, PNG and PDF files can be uploaded': form('fileType'),
  'The file is empty': form('fileEmpty'),
  'Files must be 5 MB or smaller': form('fileTooLarge'),
  'An application can have at most 10 documents': form('tooManyDocuments'),
  'A document upload did not finish. Remove it and upload it again': form('uploadUnfinished'),
  'Upload at least one identity document before you submit': form('identityRequired'),
  'The consent text has changed. Read it again and agree to the current version':
    form('consentChanged'),
  'This application has already been submitted': form('alreadySubmitted'),
  'This application has already been decided': form('alreadyDecided'),
}

export function portalFailure(error: ErrorLike | null | undefined): PortalFailure {
  if (error?.code === INSUFFICIENT_PRIVILEGE) {
    return form('forbidden')
  }
  if (error?.code === RAISED_EXCEPTION && error.message) {
    return DATABASE_MESSAGE_KEYS[error.message] ?? UNEXPECTED
  }
  if (error?.code === UNIQUE_VIOLATION && error.message?.includes(ONE_OPEN_APPLICATION)) {
    return form('applicationExists')
  }
  return UNEXPECTED
}

const OTP_ERROR_KEYS: Readonly<Record<string, string>> = {
  // A wrong code and an expired one look the same, so a guess learns nothing.
  otp_expired: 'portal.errors.codeInvalid',
  over_sms_send_rate_limit: 'portal.errors.rateLimited',
  over_request_rate_limit: 'portal.errors.rateLimited',
}

/** The message key for a Supabase Auth error from sending or checking a sign-in code. */
export function otpErrorKey(error: ErrorLike | null | undefined): string {
  const known = error?.code ? OTP_ERROR_KEYS[error.code] : undefined
  if (known) {
    return known
  }
  // The send_sms hook answers 503 while no SMS provider is set up (OPEN-QUESTIONS V2).
  if (error?.status === SERVICE_UNAVAILABLE) {
    return 'portal.errors.smsUnavailable'
  }
  return UNEXPECTED.messageKey
}

/** Every key otpErrorKey can return, for the catalog check in errors.test.ts. */
export const OTP_ERROR_KEYS_FOR_TEST: readonly string[] = [
  ...new Set([
    ...Object.values(OTP_ERROR_KEYS),
    'portal.errors.smsUnavailable',
    UNEXPECTED.messageKey,
  ]),
]
