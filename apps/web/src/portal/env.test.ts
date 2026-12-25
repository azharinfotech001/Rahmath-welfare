import { describe, expect, it } from 'vitest'
import { parsePortalEnvironment } from './env.ts'

const ENABLED = {
  MEMBER_PORTAL_ENABLED: 'true',
  NEXT_PUBLIC_SITE_URL: 'https://example.org',
  SUPABASE_URL: 'https://project.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x',
}

describe('parsePortalEnvironment', () => {
  it('is off unless MEMBER_PORTAL_ENABLED is exactly "true", and then needs nothing else', () => {
    expect(parsePortalEnvironment({})).toEqual({ enabled: false })
    expect(parsePortalEnvironment({ MEMBER_PORTAL_ENABLED: 'false' })).toEqual({ enabled: false })
    expect(parsePortalEnvironment({ MEMBER_PORTAL_ENABLED: '' })).toEqual({ enabled: false })
  })

  it('refuses a value other than "true" or "false", so a typo cannot hide the setting', () => {
    expect(() => parsePortalEnvironment({ MEMBER_PORTAL_ENABLED: 'yes' })).toThrow(
      /MEMBER_PORTAL_ENABLED/,
    )
  })

  it('reads the Supabase connection when enabled', () => {
    expect(parsePortalEnvironment(ENABLED)).toEqual({
      enabled: true,
      siteUrl: 'https://example.org',
      supabaseUrl: 'https://project.supabase.co',
      publishableKey: 'sb_publishable_x',
      isHttps: true,
    })
  })

  it('allows plain http only on this machine', () => {
    const local = {
      ...ENABLED,
      NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
      SUPABASE_URL: 'http://127.0.0.1:54321',
    }
    expect(parsePortalEnvironment(local)).toMatchObject({ enabled: true, isHttps: false })
    expect(() =>
      parsePortalEnvironment({ ...ENABLED, SUPABASE_URL: 'http://db.example.org' }),
    ).toThrow(/SUPABASE_URL must use https/)
  })

  it.each(['SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'NEXT_PUBLIC_SITE_URL'])(
    'needs %s when enabled',
    (name) => {
      expect(() => parsePortalEnvironment({ ...ENABLED, [name]: undefined })).toThrow(
        new RegExp(name),
      )
    },
  )

  it('never accepts the service-role key in place of the publishable key', () => {
    expect(() =>
      parsePortalEnvironment({ ...ENABLED, SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' }),
    ).toThrow(/publishable/)
  })
})
