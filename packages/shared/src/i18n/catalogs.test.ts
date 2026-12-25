import { TYPE, parse, type MessageFormatElement } from '@formatjs/icu-messageformat-parser'
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { INVALID_MOBILE_MESSAGE_KEY } from '../validation/phone.ts'
import { MEMBERSHIP_MESSAGE_KEYS, TELANGANA_DISTRICTS } from '../validation/membership.ts'
import { STAFF_MESSAGE_KEYS } from '../validation/staff.ts'
import { LOCALES, type Locale } from './locales.ts'

/** Message keys that shared code hands to the UI; each must exist in every catalog. */
const REFERENCED_KEYS = [
  INVALID_MOBILE_MESSAGE_KEY,
  ...Object.values(STAFF_MESSAGE_KEYS),
  ...Object.values(MEMBERSHIP_MESSAGE_KEYS),
  ...TELANGANA_DISTRICTS.map((district) => `portal.districts.${district}`),
]

function loadCatalog(locale: Locale): unknown {
  const url = new URL(`./messages/${locale}.json`, import.meta.url)
  return JSON.parse(readFileSync(url, 'utf8'))
}

function isPlainObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Flattens nested messages to dotted paths, failing loudly on anything a catalog must not hold. */
function flatten(value: unknown, path: string): ReadonlyArray<readonly [string, string]> {
  if (typeof value === 'string') {
    return [[path, value]]
  }
  if (!isPlainObject(value)) {
    throw new TypeError(`${path || '(root)'} must be a string or an object of messages`)
  }
  return Object.entries(value).flatMap(([key, child]) => {
    if (key === '' || key.includes('.')) {
      throw new TypeError(`Key "${key}" under ${path || '(root)'} must be non-empty and dot-free`)
    }
    return flatten(child, path ? `${path}.${key}` : key)
  })
}

function toMessageMap(locale: Locale): ReadonlyMap<string, string> {
  const entries = flatten(loadCatalog(locale), '')
  const map = new Map(entries)
  if (map.size !== entries.length) {
    throw new TypeError(`${locale} has duplicate message paths`)
  }
  return map
}

/**
 * The parts of a message a translation must keep: argument names and types, select options,
 * and rich-text tags. Plural categories are left out because they legitimately differ by
 * language. (The parser itself rejects a plural or select without its `other` branch.)
 */
function signature(elements: readonly MessageFormatElement[]): readonly string[] {
  return elements.flatMap((element): readonly string[] => {
    switch (element.type) {
      case TYPE.argument:
      case TYPE.number:
      case TYPE.date:
      case TYPE.time:
        return [`${element.value}:${TYPE[element.type]}`]
      case TYPE.select:
      case TYPE.plural: {
        const options = Object.keys(element.options)
        const head =
          element.type === TYPE.select
            ? `${element.value}:select(${[...options].sort().join('|')})`
            : `${element.value}:plural`
        const nested = Object.values(element.options).flatMap((option) => signature(option.value))
        return [head, ...nested]
      }
      case TYPE.tag:
        return [`<${element.value}>`, ...signature(element.children)]
      default:
        return []
    }
  })
}

function messageSignature(message: string): string {
  return [...new Set(signature(parse(message)))].sort().join(',')
}

const catalogs = new Map(LOCALES.map((locale) => [locale, toMessageMap(locale)]))
const source = catalogs.get('en') ?? new Map<string, string>()
const translated = LOCALES.filter((locale) => locale !== 'en')

describe('catalog structure checks', () => {
  test('flatten rejects a number where a message belongs', () => {
    expect(() => flatten({ count: 5 }, '')).toThrow(TypeError)
  })

  test('flatten rejects a dotted key that would collide with a nested path', () => {
    expect(() => flatten({ 'a.b': 'x', a: { b: 'y' } }, '')).toThrow(TypeError)
  })

  test('signature keeps argument names and types and ignores literal text', () => {
    expect(messageSignature('Hello {name}, you paid {amount, number}')).toBe(
      'amount:number,name:argument',
    )
  })

  test('signature treats a plural as one argument whatever its categories', () => {
    const english = '{n, plural, one {# member} other {# members}}'
    const translation = '{n, plural, other {# ارکان}}'
    expect(messageSignature(translation)).toBe(messageSignature(english))
  })

  test('signature tells a plain argument from a plural', () => {
    expect(messageSignature('{n}')).not.toBe(messageSignature('{n, plural, other {#}}'))
  })

  test('a plural without its other branch is rejected as invalid', () => {
    expect(() => messageSignature('{n, plural, one {#}}')).toThrow()
  })
})

describe('message catalogs', () => {
  test('the English source catalog is not empty', () => {
    expect(source.size).toBeGreaterThan(0)
  })

  test.each(translated)('%s has exactly the same keys as English', (locale) => {
    const keys = [...(catalogs.get(locale)?.keys() ?? [])].sort()
    expect(keys).toEqual([...source.keys()].sort())
  })

  test.each(LOCALES)('%s has no empty messages', (locale) => {
    const empty = [...(catalogs.get(locale) ?? new Map<string, string>())]
      .filter(([, message]) => message.trim() === '')
      .map(([key]) => key)
    expect(empty).toEqual([])
  })

  test.each(LOCALES)('every %s message is valid ICU syntax', (locale) => {
    for (const message of catalogs.get(locale)?.values() ?? []) {
      expect(() => parse(message)).not.toThrow()
    }
  })

  test.each(translated)('%s keeps the arguments and tags of every English message', (locale) => {
    const catalog = catalogs.get(locale) ?? new Map<string, string>()
    const mismatched = [...source]
      .filter(([key, message]) => {
        const other = catalog.get(key)
        return other !== undefined && messageSignature(other) !== messageSignature(message)
      })
      .map(([key]) => key)
    expect(mismatched).toEqual([])
  })

  test.each(REFERENCED_KEYS)('the key %s used by shared code exists in English', (key) => {
    expect(source.has(key)).toBe(true)
  })
})
