import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import {
  consentFromForm,
  formLocale,
  fromFailure,
  fromValidationError,
  readForm,
  type Translate,
} from './forms.ts'

const t: Translate = (key, values) => (values ? `${key} ${JSON.stringify(values)}` : `[${key}]`)

function form(entries: Record<string, string | Blob>): FormData {
  const data = new FormData()
  for (const [name, value] of Object.entries(entries)) {
    data.append(name, value)
  }
  return data
}

describe('readForm', () => {
  it('reads the named text fields; files and missing fields are undefined', () => {
    const data = form({ fullName: 'Ayesha', file: new Blob(['x']) })
    expect(readForm(data, ['fullName', 'file', 'missing'])).toEqual({
      fullName: 'Ayesha',
      file: undefined,
      missing: undefined,
    })
  })
})

describe('formLocale', () => {
  it('reads a supported locale and falls back to English for anything else', () => {
    expect(formLocale(form({ locale: 'ur' }))).toBe('ur')
    expect(formLocale(form({ locale: 'fr' }))).toBe('en')
    expect(formLocale(form({}))).toBe('en')
  })
})

describe('consentFromForm', () => {
  it('reads the declaration version the member saw and the language they read it in', () => {
    expect(consentFromForm(form({ locale: 'te', consentVersion: 'draft-2026-12-25' }))).toEqual({
      version: 'draft-2026-12-25',
      locale: 'te',
    })
  })

  it('records nothing when the language or the version is missing or not ours', () => {
    expect(consentFromForm(form({ locale: 'fr', consentVersion: 'draft-2026-12-25' }))).toBeNull()
    expect(consentFromForm(form({ consentVersion: 'draft-2026-12-25' }))).toBeNull()
    expect(consentFromForm(form({ locale: 'en' }))).toBeNull()
    expect(consentFromForm(form({ locale: 'en', consentVersion: '' }))).toBeNull()
    expect(consentFromForm(form({ locale: 'en', consentVersion: 'x'.repeat(65) }))).toBeNull()
  })
})

describe('fromValidationError', () => {
  it('translates the first error of each field and asks to fix the form', () => {
    const schema = z.object({
      name: z.string().min(2, { error: 'validation.membership.fullName' }),
      pin: z.string().regex(/^50/, { error: 'validation.membership.pinCode' }),
    })
    const { error } = schema.safeParse({ name: 'A', pin: '12' })
    if (!error) throw new Error('expected a validation error')
    expect(fromValidationError(error, t, { name: 'A' })).toEqual({
      status: 'error',
      message: '[portal.form.fixErrors]',
      fieldErrors: {
        name: '[validation.membership.fullName]',
        pin: '[validation.membership.pinCode]',
      },
      values: { name: 'A' },
    })
  })

  it('uses a form-level issue as the message', () => {
    const { error } = z.string({ error: 'portal.errors.fileMissing' }).safeParse(1)
    if (!error) throw new Error('expected a validation error')
    expect(fromValidationError(error, t).message).toBe('[portal.errors.fileMissing]')
  })
})

describe('fromFailure', () => {
  it('puts a field failure on its field', () => {
    expect(
      fromFailure({ messageKey: 'validation.membership.adult', field: 'dateOfBirth' }, t),
    ).toEqual({
      status: 'error',
      message: '[portal.form.fixErrors]',
      fieldErrors: { dateOfBirth: '[validation.membership.adult]' },
    })
  })

  it('shows a form failure as the message, keeping what was typed', () => {
    expect(fromFailure({ messageKey: 'portal.errors.unexpected' }, t, { a: 'b' })).toEqual({
      status: 'error',
      message: '[portal.errors.unexpected]',
      values: { a: 'b' },
    })
  })
})
