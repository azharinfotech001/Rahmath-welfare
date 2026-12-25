import { describe, expect, test } from 'vitest'
import { z, type ZodError } from 'zod'
import { failure, fromDatabaseFailure, fromValidationError, readForm, success } from './state.ts'

/** The ZodError of a parse that must fail; the test fails here if it succeeded. */
function failureOf(result: { success: boolean; error?: ZodError | undefined }): ZodError {
  if (result.success || !result.error) {
    throw new Error('Expected the parse to fail')
  }
  return result.error
}

describe('readForm', () => {
  test('reads the named text fields and nothing else', () => {
    const form = new FormData()
    form.set('email', 'a@example.com')
    form.set('extra', 'ignored')
    form.set('upload', new File(['x'], 'x.txt'))
    expect(readForm(form, ['email', 'missing', 'upload'])).toEqual({
      email: 'a@example.com',
      missing: undefined,
      upload: undefined,
    })
  })
})

describe('fromValidationError', () => {
  test('keeps the first message for each field', () => {
    const schema = z.object({
      email: z.string().min(5, { error: 'first' }).regex(/@/, { error: 'second' }),
      code: z.string().min(1, { error: 'code.required' }),
    })
    const error = failureOf(schema.safeParse({ email: 'x', code: '' }))
    expect(fromValidationError(error)).toEqual({
      status: 'error',
      messageKey: 'admin.form.fixErrors',
      fieldErrors: { email: 'first', code: 'code.required' },
    })
  })

  test('an error not tied to a field becomes the form message', () => {
    const error = failureOf(z.string({ error: 'admin.errors.bad' }).safeParse(1))
    expect(fromValidationError(error)).toEqual({
      status: 'error',
      messageKey: 'admin.errors.bad',
      fieldErrors: {},
    })
  })
})

describe('fromDatabaseFailure', () => {
  test.each([
    [{ kind: 'forbidden' } as const, { status: 'error', messageKey: 'admin.errors.forbidden' }],
    [
      { kind: 'refused', detail: 'Give a reason' } as const,
      { status: 'error', messageKey: 'admin.errors.refused', detail: 'Give a reason' },
    ],
    [{ kind: 'unexpected' } as const, { status: 'error', messageKey: 'admin.errors.unexpected' }],
  ])('%j', (input, expected) => {
    expect(fromDatabaseFailure(input)).toEqual(expected)
  })
})

test('success and failure', () => {
  expect(success('admin.staff.roleGranted')).toEqual({
    status: 'success',
    messageKey: 'admin.staff.roleGranted',
  })
  expect(failure('admin.errors.invalidCode')).toEqual({
    status: 'error',
    messageKey: 'admin.errors.invalidCode',
  })
})
