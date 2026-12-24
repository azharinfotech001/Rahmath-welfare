import { afterEach, describe, expect, test, vi } from 'vitest'
import { getEnvironment, parseEnvironment } from './env.ts'

describe('getEnvironment', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test('reads the process environment', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://example.org')
    vi.stubEnv('SITE_INDEXABLE', 'true')
    expect(getEnvironment()).toEqual({ siteUrl: 'https://example.org', isIndexable: true })
  })

  test('fails fast when the site URL is not configured', () => {
    vi.stubEnv('NEXT_PUBLIC_SITE_URL', '')
    expect(() => getEnvironment()).toThrow(/apps\/web\/\.env\.example/)
  })
})

describe('parseEnvironment', () => {
  test('accepts a local http origin and keeps the site out of search engines by default', () => {
    const env = parseEnvironment({ NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' })
    expect(env.siteUrl).toBe('http://localhost:3000')
    expect(env.isIndexable).toBe(false)
  })

  test('normalises a trailing slash away', () => {
    expect(parseEnvironment({ NEXT_PUBLIC_SITE_URL: 'https://example.org/' }).siteUrl).toBe(
      'https://example.org',
    )
  })

  test('allows indexing an https site when explicitly enabled', () => {
    const env = parseEnvironment({
      NEXT_PUBLIC_SITE_URL: 'https://example.org',
      SITE_INDEXABLE: 'true',
    })
    expect(env.isIndexable).toBe(true)
  })

  const URL_PROBLEM = /NEXT_PUBLIC_SITE_URL/
  const FLAG_PROBLEM = /SITE_INDEXABLE/

  test.each([
    ['a missing site URL', {}, URL_PROBLEM],
    ['a non-URL', { NEXT_PUBLIC_SITE_URL: 'example' }, URL_PROBLEM],
    ['a javascript: URL', { NEXT_PUBLIC_SITE_URL: 'javascript:alert(1)' }, URL_PROBLEM],
    ['an ftp URL', { NEXT_PUBLIC_SITE_URL: 'ftp://example.org' }, URL_PROBLEM],
    ['a URL with a path', { NEXT_PUBLIC_SITE_URL: 'https://example.org/en' }, URL_PROBLEM],
    ['a URL with a query', { NEXT_PUBLIC_SITE_URL: 'https://example.org/?a=1' }, URL_PROBLEM],
    ['a URL with a fragment', { NEXT_PUBLIC_SITE_URL: 'https://example.org/#top' }, URL_PROBLEM],
    [
      'a URL with credentials',
      { NEXT_PUBLIC_SITE_URL: 'https://user:pw@example.org' },
      URL_PROBLEM,
    ],
    [
      'indexing an http site',
      { NEXT_PUBLIC_SITE_URL: 'http://example.org', SITE_INDEXABLE: 'true' },
      FLAG_PROBLEM,
    ],
    [
      'indexing localhost',
      { NEXT_PUBLIC_SITE_URL: 'https://localhost', SITE_INDEXABLE: 'true' },
      FLAG_PROBLEM,
    ],
    [
      'indexing a loopback address',
      { NEXT_PUBLIC_SITE_URL: 'https://127.0.0.1', SITE_INDEXABLE: 'true' },
      FLAG_PROBLEM,
    ],
    [
      'an unclear indexing flag',
      { NEXT_PUBLIC_SITE_URL: 'https://example.org', SITE_INDEXABLE: 'yes' },
      FLAG_PROBLEM,
    ],
  ])('rejects %s with a message naming the variable', (_label, source, problem) => {
    expect(() => parseEnvironment(source)).toThrow(problem)
  })
})
