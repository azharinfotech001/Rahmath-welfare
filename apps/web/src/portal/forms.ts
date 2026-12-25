import { isLocale, type Locale } from '@rahmath/shared/i18n'
import type { ZodError } from 'zod'
import type { PortalFailure } from './errors.ts'

/**
 * What a portal server action hands back to its form. Messages are already translated on the
 * server, so the browser needs no message catalogs and never sees a database error.
 */
export interface FormState {
  readonly status: 'idle' | 'error' | 'success'
  readonly message?: string
  readonly fieldErrors?: Readonly<Record<string, string>>
  /** After a refusal, what the member typed, so the form can show it again. */
  readonly values?: Readonly<Record<string, string | undefined>>
}

export const IDLE: FormState = { status: 'idle' }

export type Translate = (key: string, values?: Readonly<Record<string, string>>) => string

/** The named text fields of a submitted form; files and missing fields are undefined. */
export function readForm(
  formData: FormData,
  fields: readonly string[],
): Readonly<Record<string, string | undefined>> {
  return Object.fromEntries(
    fields.map((field) => {
      const value = formData.get(field)
      return [field, typeof value === 'string' ? value : undefined]
    }),
  )
}

/** The page's language, sent as a hidden field; anything else is English. */
export function formLocale(formData: FormData): Locale {
  const value = formData.get('locale')
  return typeof value === 'string' && isLocale(value) ? value : 'en'
}

const MAX_CONSENT_VERSION_LENGTH = 64

/**
 * The declaration the member agreed to: the version the page showed (a hidden field), and the
 * language it was read in. Unlike formLocale there is no fallback: consent is never recorded in
 * a language or version the member was not shown. The database refuses a version that is no
 * longer current.
 */
export function consentFromForm(
  formData: FormData,
): { readonly version: string; readonly locale: Locale } | null {
  const locale = formData.get('locale')
  const version = formData.get('consentVersion')
  if (typeof locale !== 'string' || !isLocale(locale) || typeof version !== 'string') {
    return null
  }
  if (version.length === 0 || version.length > MAX_CONSENT_VERSION_LENGTH) {
    return null
  }
  return { version, locale }
}

function withValues(
  state: FormState,
  values: Readonly<Record<string, string | undefined>> | undefined,
): FormState {
  return values ? { ...state, values } : state
}

export function fromValidationError(
  error: ZodError,
  t: Translate,
  values?: Readonly<Record<string, string | undefined>>,
): FormState {
  const fieldErrors: Record<string, string> = {}
  let formMessage: string | undefined
  for (const issue of error.issues) {
    const field = issue.path[0]
    if (typeof field === 'string') {
      fieldErrors[field] ??= t(issue.message)
    } else {
      formMessage ??= t(issue.message)
    }
  }
  const state: FormState = {
    status: 'error',
    message: formMessage ?? t('portal.form.fixErrors'),
    ...(Object.keys(fieldErrors).length > 0 ? { fieldErrors } : {}),
  }
  return withValues(state, values)
}

export function fromFailure(
  failure: PortalFailure,
  t: Translate,
  values?: Readonly<Record<string, string | undefined>>,
): FormState {
  const state: FormState = failure.field
    ? {
        status: 'error',
        message: t('portal.form.fixErrors'),
        fieldErrors: { [failure.field]: t(failure.messageKey) },
      }
    : { status: 'error', message: t(failure.messageKey) }
  return withValues(state, values)
}
