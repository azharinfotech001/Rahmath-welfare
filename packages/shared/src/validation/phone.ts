import { z } from 'zod'

/** i18n key for the error shown when a mobile number is invalid; resolved by the UI. */
export const INVALID_MOBILE_MESSAGE_KEY = 'validation.mobile.invalid'

/** Longest raw input accepted, generous for "+91 98765 43210" with stray spaces. */
const MAX_INPUT_LENGTH = 32
// Invisible format characters (bidi marks pasted from contacts, zero-width joiners).
const FORMAT_CHARACTERS = /\p{Cf}/gu
// Whitespace and every kind of dash or hyphen.
const SEPARATORS = /[\s\p{Pd}]/gu
// Arabic-Indic (U+0660) and Extended Arabic-Indic (U+06F0, used on Urdu keyboards) digits.
const ARABIC_INDIC_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g
const ARABIC_INDIC_ZERO = 0x0660
const EXTENDED_ARABIC_INDIC_ZERO = 0x06f0
// Optional +91 or 91 country code, then 10 digits starting 6-9 (Indian mobile numbering).
const INDIAN_MOBILE = /^(?:\+?91)?[6-9]\d{9}$/
const SUBSCRIBER_DIGITS = 10

function toWesternDigit(digit: string): string {
  const code = digit.charCodeAt(0)
  const zero = code >= EXTENDED_ARABIC_INDIC_ZERO ? EXTENDED_ARABIC_INDIC_ZERO : ARABIC_INDIC_ZERO
  return String(code - zero)
}

function normaliseTyping(value: string): string {
  return value
    .normalize('NFKC') // full-width digits and plus sign become ASCII
    .replace(FORMAT_CHARACTERS, '')
    .replace(SEPARATORS, '')
    .replace(ARABIC_INDIC_DIGITS, toWesternDigit)
}

/**
 * Validates an Indian mobile number as typed or pasted by a person ("98765 43210",
 * "+91-98765-43210", Urdu-keyboard digits) and normalises it to E.164 ("+919876543210") for
 * storage and OTP delivery. OTP verification remains the real proof of a correct number.
 */
export const indianMobileSchema = z
  .string({ error: INVALID_MOBILE_MESSAGE_KEY })
  .max(MAX_INPUT_LENGTH, { error: INVALID_MOBILE_MESSAGE_KEY })
  .transform(normaliseTyping)
  .pipe(z.string().regex(INDIAN_MOBILE, { error: INVALID_MOBILE_MESSAGE_KEY }))
  .transform((digits) => `+91${digits.slice(-SUBSCRIBER_DIGITS)}`)

export type IndianMobile = z.output<typeof indianMobileSchema>
