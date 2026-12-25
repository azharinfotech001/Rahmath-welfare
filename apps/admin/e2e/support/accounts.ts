/** Demo staff from supabase/seed.sql (local development only, clearly labelled DEMO). */
export const DEMO_PASSWORD = 'DemoOnly2026Local'

export const DEMO = {
  superAdminA: { email: 'demo.superadmin.a@example.com', name: 'DEMO Super Admin A' },
  superAdminB: { email: 'demo.superadmin.b@example.com', name: 'DEMO Super Admin B' },
  auditor: { email: 'demo.auditor@example.com', name: 'DEMO Auditor' },
  membershipOfficer: { email: 'demo.membership@example.com', name: 'DEMO Membership Officer' },
} as const

/**
 * A local test number with no seed account (supabase/config.jsonc, code 123456), so the
 * membership journey starts from nothing. It needs a fresh seed: run `pnpm db:reset` first.
 */
export const APPLICANT = {
  mobile: '9000000004',
  phone: '919000000004',
  otp: '123456',
  name: 'DEMO E2E Applicant',
  firstName: 'DEMO',
} as const
