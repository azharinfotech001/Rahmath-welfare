import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'

/**
 * Plan acceptance test: phone numbers, email addresses, postal PIN codes and registration
 * numbers may appear only in src/content/organization.ts, so no unverified fact can slip
 * into a page, a component or a translation.
 */
const SENSITIVE_PATTERNS: Readonly<Record<string, RegExp>> = {
  'mobile number': /(?<!\d)(?:\+?91[\s.-]?)?[6-9](?:[\s.-]?\d){9}(?!\d)/,
  'landline number': /(?<!\d)\(?0\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}(?!\d)/,
  'email address': /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/,
  'PIN code': /(?<![\d#])(?<!\d\.)[1-8]\d{2}\s?\d{3}(?![\d%])/,
  'registration number':
    /\bReg(?:d|istration|istered)?\.?\s*(?:No|Number)\.?\s*[:#]?\s*[A-Z0-9/-]*\d/i,
}

/** Arabic-Indic, Extended Arabic-Indic (Urdu) and Telugu digits, read as ASCII digits. */
const DIGIT_BLOCKS = [0x0660, 0x06f0, 0x0c66]

function toAsciiDigits(text: string): string {
  return text.replace(/[\u0660-\u0669\u06f0-\u06f9\u0c66-\u0c6f]/g, (digit) => {
    const code = digit.charCodeAt(0)
    const zero = DIGIT_BLOCKS.find((block) => code >= block && code <= block + 9) ?? code
    return String(code - zero)
  })
}

const REPOSITORY_ROOT = fileURLToPath(new URL('../../../../', import.meta.url))
const SCANNED_DIRECTORIES = ['apps/web/src', 'packages/ui-web/src', 'packages/shared/src/i18n']
const SCANNED_EXTENSIONS = /\.(?:tsx?|css|json)$/
const ALLOWED_FILES = new Set(['apps/web/src/content/organization.ts'])

function filesUnder(directory: string): readonly string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name)
    return statSync(path).isDirectory() ? filesUnder(path) : [path]
  })
}

function findSensitiveLiterals(text: string): readonly string[] {
  const normalised = toAsciiDigits(text)
  return Object.entries(SENSITIVE_PATTERNS)
    .filter(([, pattern]) => pattern.test(normalised))
    .map(([kind]) => kind)
}

describe('sensitive-literal patterns', () => {
  test.each([
    ['Call 98765 43210', 'mobile number'],
    ['+91-9876543210', 'mobile number'],
    ['0878 2345678', 'landline number'],
    ['write to office@example.org', 'email address'],
    ['Karimnagar 505001', 'PIN code'],
    ['Reg. No. 123/2015', 'registration number'],
    ['Karimnagar 505 001', 'PIN code'],
    ['PIN.505001', 'PIN code'],
    ['987-654-3210', 'mobile number'],
    ['+91 987 654 3210', 'mobile number'],
    ['(0878) 2345678', 'landline number'],
    ['0878-234-5678', 'landline number'],
    ['\u0669\u0668\u0667\u0666\u0665\u0664\u0663\u0662\u0661\u0660', 'mobile number'],
    ['\u06f9\u06f8\u06f7\u06f6\u06f5\u06f4\u06f3\u06f2\u06f1\u06f0', 'mobile number'],
    ['\u0c6f\u0c6e\u0c6d\u0c6c\u0c6b\u0c6a\u0c69\u0c68\u0c67\u0c66', 'mobile number'],
    ['Regd. No. 123/2015', 'registration number'],
  ])('recognise %j as a %s', (text, kind) => {
    expect(findSensitiveLiterals(text)).toContain(kind)
  })

  test.each([
    '#486581',
    '1.25rem',
    '0.94rem + 0.27vw',
    'Registration number',
    'max-age=63072000',
    'opacity 0.505001',
    '© {year} Rahmath Welfare Society',
  ])('ignore the harmless %j', (text) => {
    expect(findSensitiveLiterals(text)).toEqual([])
  })
})

describe('organization facts live only in the content file', () => {
  const files = SCANNED_DIRECTORIES.flatMap((directory) =>
    filesUnder(join(REPOSITORY_ROOT, directory)),
  )
    .map((path) => relative(REPOSITORY_ROOT, path))
    .filter((path) => SCANNED_EXTENSIONS.test(path) && !/\.test\.tsx?$/.test(path))
    .filter((path) => !ALLOWED_FILES.has(path))

  test('scans the web app, the shared components and every message catalog', () => {
    expect(files.some((path) => path.endsWith('messages/ur.json'))).toBe(true)
    expect(files.some((path) => path.startsWith('apps/web/src/app/'))).toBe(true)
  })

  test.each(files)('%s contains no phone, email, PIN or registration number', (path) => {
    const text = readFileSync(join(REPOSITORY_ROOT, path), 'utf8')
    expect(findSensitiveLiterals(text)).toEqual([])
  })
})
