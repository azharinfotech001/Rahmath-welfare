import { z } from 'zod'

/** The staff roles, in the order of the database enum public.app_role (tested). */
export const STAFF_ROLES = [
  'super_admin',
  'society_admin',
  'membership_officer',
  'loan_officer',
  'committee_member',
  'finance_officer',
  'collection_officer',
  'auditor',
] as const

export type StaffRole = (typeof STAFF_ROLES)[number]

/** Super admin is granted and removed only through a request a second super admin approves. */
export const DIRECTLY_GRANTABLE_ROLES = STAFF_ROLES.filter(
  (role): role is Exclude<StaffRole, 'super_admin'> => role !== 'super_admin',
)

/** i18n keys for the errors below; every one exists in each message catalog (tested there). */
export const STAFF_MESSAGE_KEYS = {
  email: 'validation.staff.email',
  passwordRequired: 'validation.staff.passwordRequired',
  passwordWeak: 'validation.staff.passwordWeak',
  passwordMismatch: 'validation.staff.passwordMismatch',
  totpCode: 'validation.staff.totpCode',
  reason: 'validation.staff.reason',
  fullName: 'validation.staff.fullName',
  designation: 'validation.staff.designation',
  role: 'validation.staff.role',
  invalidRequest: 'validation.staff.invalidRequest',
} as const

const MAX_EMAIL_LENGTH = 254
const MAX_PASSWORD_LENGTH = 200
// Matches the database: auth.minimum_password_length and lower_upper_letters_digits.
const MIN_PASSWORD_LENGTH = 12
const TOTP_DIGITS = /^\d{6}$/
const MIN_REASON_LENGTH = 3
// The shortest limit any reason column has (staff_profiles.status_reason).
const MAX_REASON_LENGTH = 300
const MAX_NAME_LENGTH = 120
const ARABIC_INDIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g
const EXTENDED_ARABIC_INDIC_ZERO = 0x06f0
const ARABIC_INDIC_ZERO = 0x0660

function toWesternDigits(value: string): string {
  return value.replace(ARABIC_INDIC_DIGITS, (digit) => {
    const code = digit.charCodeAt(0)
    const zero = code >= EXTENDED_ARABIC_INDIC_ZERO ? EXTENDED_ARABIC_INDIC_ZERO : ARABIC_INDIC_ZERO
    return String(code - zero)
  })
}

const collapseSpaces = (value: string): string => value.trim().replace(/\s+/g, ' ')

const emailSchema = z
  .string({ error: STAFF_MESSAGE_KEYS.email })
  .trim()
  .toLowerCase()
  .max(MAX_EMAIL_LENGTH, { error: STAFF_MESSAGE_KEYS.email })
  .pipe(z.email({ error: STAFF_MESSAGE_KEYS.email }))

const idSchema = z.uuid({ error: STAFF_MESSAGE_KEYS.invalidRequest })

export const staffReasonSchema = z
  .string({ error: STAFF_MESSAGE_KEYS.reason })
  .transform(collapseSpaces)
  .pipe(
    z
      .string()
      .min(MIN_REASON_LENGTH, { error: STAFF_MESSAGE_KEYS.reason })
      .max(MAX_REASON_LENGTH, { error: STAFF_MESSAGE_KEYS.reason }),
  )

/** The password is passed on exactly as typed; only its presence and length are checked. */
export const signInSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: STAFF_MESSAGE_KEYS.passwordRequired })
    .min(1, { error: STAFF_MESSAGE_KEYS.passwordRequired })
    .max(MAX_PASSWORD_LENGTH, { error: STAFF_MESSAGE_KEYS.passwordRequired }),
})

/** A six-digit authenticator code, typed with spaces or on an Urdu keyboard. */
export const totpCodeSchema = z
  .string({ error: STAFF_MESSAGE_KEYS.totpCode })
  .transform((value) => toWesternDigits(value.normalize('NFKC')).replace(/\s/g, ''))
  .pipe(z.string().regex(TOTP_DIGITS, { error: STAFF_MESSAGE_KEYS.totpCode }))

export const newPasswordSchema = z
  .object({
    password: z
      .string({ error: STAFF_MESSAGE_KEYS.passwordWeak })
      .min(MIN_PASSWORD_LENGTH, { error: STAFF_MESSAGE_KEYS.passwordWeak })
      .max(MAX_PASSWORD_LENGTH, { error: STAFF_MESSAGE_KEYS.passwordWeak })
      .regex(/[a-z]/, { error: STAFF_MESSAGE_KEYS.passwordWeak })
      .regex(/[A-Z]/, { error: STAFF_MESSAGE_KEYS.passwordWeak })
      .regex(/[0-9]/, { error: STAFF_MESSAGE_KEYS.passwordWeak }),
    confirmation: z.string({ error: STAFF_MESSAGE_KEYS.passwordMismatch }),
  })
  .refine((value) => value.password === value.confirmation, {
    error: STAFF_MESSAGE_KEYS.passwordMismatch,
    path: ['confirmation'],
  })

export const staffInviteSchema = z.object({
  email: emailSchema,
  fullName: z
    .string({ error: STAFF_MESSAGE_KEYS.fullName })
    .transform(collapseSpaces)
    .pipe(
      z
        .string()
        .min(1, { error: STAFF_MESSAGE_KEYS.fullName })
        .max(MAX_NAME_LENGTH, { error: STAFF_MESSAGE_KEYS.fullName }),
    ),
  designation: z
    .string({ error: STAFF_MESSAGE_KEYS.designation })
    .transform(collapseSpaces)
    .pipe(z.string().max(MAX_NAME_LENGTH, { error: STAFF_MESSAGE_KEYS.designation }))
    .transform((value) => (value === '' ? null : value)),
})

export const roleChangeSchema = z.object({
  userId: idSchema,
  role: z.enum(DIRECTLY_GRANTABLE_ROLES, { error: STAFF_MESSAGE_KEYS.role }),
  reason: staffReasonSchema,
})

export const staffStatusSchema = z.object({
  userId: idSchema,
  makeActive: z
    .enum(['true', 'false'], { error: STAFF_MESSAGE_KEYS.invalidRequest })
    .transform((value) => value === 'true'),
  reason: staffReasonSchema,
})

export const superAdminChangeSchema = z.object({
  userId: idSchema,
  change: z.enum(['grant', 'revoke'], { error: STAFF_MESSAGE_KEYS.invalidRequest }),
  reason: staffReasonSchema,
})

export const superAdminDecisionSchema = z.object({
  requestId: idSchema,
  reason: staffReasonSchema,
})

export type SignInInput = z.infer<typeof signInSchema>
export type StaffInviteInput = z.infer<typeof staffInviteSchema>
export type RoleChangeInput = z.infer<typeof roleChangeSchema>
