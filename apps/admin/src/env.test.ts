import { afterEach, describe, expect, test, vi } from 'vitest'
import { getEnvironment, parseEnvironment } from './env.ts'

const LOCAL = {
  ADMIN_SITE_URL: 'http://localhost:3001',
  SUPABASE_URL: 'http://127.0.0.1:54321',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_local',
}

describe('parseEnvironment', () => {
  test('accepts the local stack', () => {
    expect(parseEnvironment(LOCAL)).toEqual({
      siteUrl: 'http://localhost:3001',
      supabaseUrl: 'http://127.0.0.1:54321',
      publishableKey: 'sb_publishable_local',
      isHttps: false,
    })
  })

  test('normalises trailing slashes away and reports https', () => {
    const env = parseEnvironment({
      ADMIN_SITE_URL: 'https://admin.example.org/',
      SUPABASE_URL: 'https://project.supabase.co/',
      SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x',
    })
    expect(env.siteUrl).toBe('https://admin.example.org')
    expect(env.supabaseUrl).toBe('https://project.supabase.co')
    expect(env.isHttps).toBe(true)
  })

  test.each([
    [{ ...LOCAL, ADMIN_SITE_URL: 'http://admin.example.org' }, /ADMIN_SITE_URL/],
    [{ ...LOCAL, SUPABASE_URL: 'http://project.supabase.co' }, /SUPABASE_URL/],
    [{ ...LOCAL, ADMIN_SITE_URL: 'https://admin.example.org/path' }, /ADMIN_SITE_URL/],
    [{ ...LOCAL, ADMIN_SITE_URL: undefined }, /ADMIN_SITE_URL/],
    [{ ...LOCAL, SUPABASE_PUBLISHABLE_KEY: '' }, /SUPABASE_PUBLISHABLE_KEY/],
  ])('refuses %j', (source, message) => {
    expect(() => parseEnvironment(source)).toThrow(message)
  })

  test('points to the example file when something is missing', () => {
    expect(() => parseEnvironment({})).toThrow(/apps\/admin\/\.env\.example/)
  })
})

describe('process environment', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  test('getEnvironment reads it', () => {
    vi.stubEnv('ADMIN_SITE_URL', LOCAL.ADMIN_SITE_URL)
    vi.stubEnv('SUPABASE_URL', LOCAL.SUPABASE_URL)
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', LOCAL.SUPABASE_PUBLISHABLE_KEY)
    expect(getEnvironment().siteUrl).toBe('http://localhost:3001')
  })
})
