/** Demo staff from supabase/seed.sql (local development only, clearly labelled DEMO). */
export const DEMO_PASSWORD = 'DemoOnly2026Local'

export const DEMO = {
  superAdminA: { email: 'demo.superadmin.a@example.com', name: 'DEMO Super Admin A' },
  superAdminB: { email: 'demo.superadmin.b@example.com', name: 'DEMO Super Admin B' },
  auditor: { email: 'demo.auditor@example.com', name: 'DEMO Auditor' },
} as const
