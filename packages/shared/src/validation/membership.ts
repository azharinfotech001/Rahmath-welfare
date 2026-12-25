import { z } from 'zod'

/**
 * The 33 districts of Telangana, as private.telangana_districts() spells them (tested). Stored
 * values are these English names; the UI shows each in the reader's language.
 */
export const TELANGANA_DISTRICTS = [
  'Adilabad',
  'Bhadradri Kothagudem',
  'Hanumakonda',
  'Hyderabad',
  'Jagtial',
  'Jangaon',
  'Jayashankar Bhupalpally',
  'Jogulamba Gadwal',
  'Kamareddy',
  'Karimnagar',
  'Khammam',
  'Kumuram Bheem Asifabad',
  'Mahabubabad',
  'Mahabubnagar',
  'Mancherial',
  'Medak',
  'Medchal-Malkajgiri',
  'Mulugu',
  'Nagarkurnool',
  'Nalgonda',
  'Narayanpet',
  'Nirmal',
  'Nizamabad',
  'Peddapalli',
  'Rajanna Sircilla',
  'Ranga Reddy',
  'Sangareddy',
  'Siddipet',
  'Suryapet',
  'Vikarabad',
  'Wanaparthy',
  'Warangal',
  'Yadadri Bhuvanagiri',
] as const

export type TelanganaDistrict = (typeof TELANGANA_DISTRICTS)[number]

/**
 * The consent and declaration text version an applicant agrees to. It must equal
 * private.current_consent_version() (tested); change both together, with the text. Draft until
 * the lawyer approves the wording (OPEN-QUESTIONS L7).
 */
export const CONSENT_NOTICE_VERSION = 'draft-2026-12-25'

/** i18n keys for the errors below; every one exists in each message catalog (tested there). */
export const MEMBERSHIP_MESSAGE_KEYS = {
  fullName: 'validation.membership.fullName',
  dateOfBirth: 'validation.membership.dateOfBirth',
  adult: 'validation.membership.adult',
  addressLine: 'validation.membership.addressLine',
  district: 'validation.membership.district',
  pinCode: 'validation.membership.pinCode',
  occupation: 'validation.membership.occupation',
  email: 'validation.membership.email',
  otp: 'validation.membership.otp',
  reason: 'validation.membership.reason',
  invalidRequest: 'validation.membership.invalidRequest',
} as const

// Limits match the checks in private.check_application_details() and private.check_reason().
const NAME_LENGTH = { min: 2, max: 120 }
const ADDRESS_LENGTH = { min: 5, max: 300 }
const OCCUPATION_LENGTH = { min: 2, max: 120 }
const REASON_LENGTH = { min: 3, max: 1000 }
const MAX_EMAIL_LENGTH = 254
const ADULT_AGE_YEARS = 18
const EARLIEST_BIRTH_DATE = '1900-01-02'
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const TELANGANA_PIN = /^50\d{4}$/
const OTP_DIGITS = /^\d{6}$/
const ARABIC_INDIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g
const EXTENDED_ARABIC_INDIC_ZERO = 0x06f0
const ARABIC_INDIC_ZERO = 0x0660

function toWesternDigits(value: string): string {
  return value.normalize('NFKC').replace(ARABIC_INDIC_DIGITS, (digit) => {
    const code = digit.charCodeAt(0)
    const zero = code >= EXTENDED_ARABIC_INDIC_ZERO ? EXTENDED_ARABIC_INDIC_ZERO : ARABIC_INDIC_ZERO
    return String(code - zero)
  })
}

const collapseSpaces = (value: string): string => value.trim().replace(/\s+/g, ' ')

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/** Whether an ISO date names a real calendar day ("1990-02-30" does not). */
function isCalendarDate(value: string): boolean {
  const match = ISO_DATE.exec(value)
  if (!match) return false
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)
}

/**
 * Whether someone born on `dateOfBirth` is 18 on `today` (both ISO dates, India time). Mirrors
 * Postgres `today - interval '18 years'`, which moves 29 February back to 28 February.
 */
export function isAdultOn(dateOfBirth: string, today: string): boolean {
  const [year, month, day] = today.split('-').map(Number) as [number, number, number]
  const cutoffYear = year - ADULT_AGE_YEARS
  const cutoffDay = Math.min(day, daysInMonth(cutoffYear, month))
  const cutoff = `${cutoffYear}-${String(month).padStart(2, '0')}-${String(cutoffDay).padStart(2, '0')}`
  return dateOfBirth <= cutoff
}

function textField(key: string, length: { min: number; max: number }) {
  return z
    .string({ error: key })
    .transform(collapseSpaces)
    .pipe(z.string().min(length.min, { error: key }).max(length.max, { error: key }))
}

/**
 * The applicant's details, as the form sends them. `today` is the India-time date the age is
 * checked against; the database checks it again on save and on submission.
 */
export function applicationDetailsSchema(today: string) {
  return z.object({
    fullName: textField(MEMBERSHIP_MESSAGE_KEYS.fullName, NAME_LENGTH),
    dateOfBirth: z
      .string({ error: MEMBERSHIP_MESSAGE_KEYS.dateOfBirth })
      .refine((value) => isCalendarDate(value) && value >= EARLIEST_BIRTH_DATE, {
        error: MEMBERSHIP_MESSAGE_KEYS.dateOfBirth,
        abort: true,
      })
      .refine((value) => isAdultOn(value, today), { error: MEMBERSHIP_MESSAGE_KEYS.adult }),
    addressLine: textField(MEMBERSHIP_MESSAGE_KEYS.addressLine, ADDRESS_LENGTH),
    district: z.enum(TELANGANA_DISTRICTS, { error: MEMBERSHIP_MESSAGE_KEYS.district }),
    pinCode: z
      .string({ error: MEMBERSHIP_MESSAGE_KEYS.pinCode })
      .transform((value) => toWesternDigits(value).replace(/\s/g, ''))
      .pipe(z.string().regex(TELANGANA_PIN, { error: MEMBERSHIP_MESSAGE_KEYS.pinCode })),
    occupation: textField(MEMBERSHIP_MESSAGE_KEYS.occupation, OCCUPATION_LENGTH),
    email: z
      .string({ error: MEMBERSHIP_MESSAGE_KEYS.email })
      .trim()
      .toLowerCase()
      .pipe(
        z.union([
          z.literal('').transform(() => null),
          z
            .email({ error: MEMBERSHIP_MESSAGE_KEYS.email })
            .max(MAX_EMAIL_LENGTH, { error: MEMBERSHIP_MESSAGE_KEYS.email }),
        ]),
      ),
  })
}

export type ApplicationDetails = z.output<ReturnType<typeof applicationDetailsSchema>>

/** The six-digit sign-in code sent by SMS, typed with spaces or on an Urdu keyboard. */
export const memberOtpSchema = z
  .string({ error: MEMBERSHIP_MESSAGE_KEYS.otp })
  .transform((value) => toWesternDigits(value).replace(/\s/g, ''))
  .pipe(z.string().regex(OTP_DIGITS, { error: MEMBERSHIP_MESSAGE_KEYS.otp }))

/** A reason the applicant or member will read: information requested, rejection, suspension. */
export const membershipReasonSchema = textField(MEMBERSHIP_MESSAGE_KEYS.reason, REASON_LENGTH)

// Officer forms ---------------------------------------------------------------------------------
// Ids come from hidden fields, so a bad one means a tampered or stale form, not a typing error.

const recordIdSchema = z.uuid({ error: MEMBERSHIP_MESSAGE_KEYS.invalidRequest })

/** Taking an application into review, or approving it. */
export const applicationIdSchema = z.object({ applicationId: recordIdSchema })

/** Asking the applicant for more information, or rejecting: the applicant reads the reason. */
export const applicationDecisionSchema = z.object({
  applicationId: recordIdSchema,
  reason: membershipReasonSchema,
})

/**
 * Verifying or rejecting one document. Only a rejection keeps a note, because the applicant
 * reads it (as public.review_member_document() stores it); a verification drops anything typed.
 */
export const documentReviewSchema = z
  .object({
    documentId: recordIdSchema,
    decision: z.enum(['verified', 'rejected'], { error: MEMBERSHIP_MESSAGE_KEYS.invalidRequest }),
    note: z.string().optional(),
  })
  .transform(({ documentId, decision, note }, context) => {
    if (decision === 'verified') {
      return { documentId, decision, note: null }
    }
    const checked = membershipReasonSchema.safeParse(note ?? '')
    if (!checked.success) {
      context.addIssue({ code: 'custom', path: ['note'], message: MEMBERSHIP_MESSAGE_KEYS.reason })
      return z.NEVER
    }
    return { documentId, decision, note: checked.data }
  })

/** Suspending or reinstating a member; the member reads the reason. */
export const memberStatusSchema = z.object({
  memberId: recordIdSchema,
  status: z.enum(['active', 'suspended'], { error: MEMBERSHIP_MESSAGE_KEYS.invalidRequest }),
  reason: membershipReasonSchema,
})

export type DocumentReviewInput = z.output<typeof documentReviewSchema>
