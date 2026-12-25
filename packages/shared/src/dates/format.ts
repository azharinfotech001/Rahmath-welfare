import { LOCALE_META, type Locale } from '../i18n/locales.ts'

/** All dates are shown in India Standard Time, whatever the viewer's device setting. */
export const INDIA_TIME_ZONE = 'Asia/Kolkata'

export type DateStyle = 'short' | 'long'

const shortFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: INDIA_TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

const longFormatters = new Map<Locale, Intl.DateTimeFormat>()

function longFormatter(locale: Locale): Intl.DateTimeFormat {
  const cached = longFormatters.get(locale)
  if (cached) {
    return cached
  }
  // -u-nu-latn forces Western digits (ADR-0002, ADR-0006), including for ur-IN.
  const formatter = new Intl.DateTimeFormat(`${LOCALE_META[locale].htmlLang}-u-nu-latn`, {
    timeZone: INDIA_TIME_ZONE,
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  longFormatters.set(locale, formatter)
  return formatter
}

/** Records before 1900 or after 2999 are treated as data errors, not dates to display. */
const MIN_YEAR = 1900
const MAX_YEAR = 2999
const MAX_INPUT_LENGTH = 40
// A calendar date, or a timestamp that states its offset (as Postgres timestamptz serialises).
// A timestamp without an offset is rejected: JavaScript would read it in the device's zone.
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const ISO_TIMESTAMP =
  /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:\d{2})$/

function describeDate(date: Date): string {
  return Number.isNaN(date.getTime()) ? 'Invalid Date' : date.toISOString()
}

function invalid(value: Date | string): RangeError {
  const shown = typeof value === 'string' ? value.slice(0, MAX_INPUT_LENGTH) : describeDate(value)
  return new RangeError(`Not a valid date: "${shown}"`)
}

function isRealCalendarDate(year: number, month: number, day: number): boolean {
  const probe = new Date(Date.UTC(year, month - 1, day))
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  )
}

function parseIsoString(value: string): Date {
  const match = ISO_DATE.exec(value) ?? ISO_TIMESTAMP.exec(value)
  if (!match || !isRealCalendarDate(Number(match[1]), Number(match[2]), Number(match[3]))) {
    throw invalid(value)
  }
  return new Date(value)
}

function toValidDate(value: Date | string): Date {
  const date = value instanceof Date ? value : parseIsoString(value)
  const year = date.getUTCFullYear()
  if (Number.isNaN(date.getTime()) || year < MIN_YEAR || year > MAX_YEAR) {
    throw invalid(value)
  }
  return date
}

function formatShort(date: Date): string {
  const parts = new Map(shortFormatter.formatToParts(date).map((part) => [part.type, part.value]))
  return `${parts.get('day')}/${parts.get('month')}/${parts.get('year')}`
}

/**
 * Strings must be `YYYY-MM-DD` or an ISO timestamp with `Z` or an offset; anything else throws
 * a RangeError, so an impossible or ambiguous date is never silently shown as another date.
 *
 * Formats a date in Indian style: `short` is DD/MM/YYYY in every language; `long` uses the
 * language's month name ("24 December 2026"). Both use India time and Western digits.
 */
export function formatDate(value: Date | string, locale: Locale, style: DateStyle): string {
  const date = toValidDate(value)
  return style === 'short' ? formatShort(date) : longFormatter(locale).format(date)
}

const ISO_DATE_PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: INDIA_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  numberingSystem: 'latn',
})

/**
 * Today's date in India as YYYY-MM-DD: the date age checks and membership start dates use,
 * matching (now() at time zone 'Asia/Kolkata')::date in the database.
 */
export function indiaToday(now: Date = new Date()): string {
  const parts = Object.fromEntries(
    ISO_DATE_PARTS.formatToParts(now).map((part) => [part.type, part.value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}`
}
