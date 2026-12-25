import type { ZodError } from 'zod'
import type { DatabaseFailure } from '../auth/errors.ts'

/**
 * What a server action hands back to its form. Messages are i18n keys, translated in the
 * browser; `detail` is a database refusal shown as written (see src/auth/errors.ts).
 */
export interface FormState {
  readonly status: 'idle' | 'error' | 'success'
  readonly messageKey?: string
  /** Values for the message's {placeholders}, for example the invited email address. */
  readonly messageValues?: Readonly<Record<string, string>>
  readonly detail?: string
  readonly fieldErrors?: Readonly<Record<string, string>>
  /** After a refusal, what was typed in fields that are safe to show again (useFormAction). */
  readonly values?: Readonly<Record<string, string>>
}

export const IDLE: FormState = { status: 'idle' }

export const success = (messageKey: string): FormState => ({ status: 'success', messageKey })

export const failure = (messageKey: string): FormState => ({ status: 'error', messageKey })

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

export function fromValidationError(error: ZodError): FormState {
  const fieldErrors: Record<string, string> = {}
  let formMessage: string | undefined
  for (const issue of error.issues) {
    const field = issue.path[0]
    if (typeof field === 'string') {
      fieldErrors[field] ??= issue.message
    } else {
      formMessage ??= issue.message
    }
  }
  return {
    status: 'error',
    messageKey: formMessage ?? 'admin.form.fixErrors',
    fieldErrors,
  }
}

export function fromDatabaseFailure(failed: DatabaseFailure): FormState {
  switch (failed.kind) {
    case 'forbidden':
      return failure('admin.errors.forbidden')
    case 'refused':
      return { status: 'error', messageKey: 'admin.errors.refused', detail: failed.detail }
    case 'unexpected':
      return failure('admin.errors.unexpected')
  }
}
