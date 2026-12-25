import { randomBytes } from 'node:crypto'
import { defineConfig, devices } from '@playwright/test'
import { WEB_PORT, WEB_URL } from './e2e/support/portal.ts'
import { localStack } from './e2e/support/stack.ts'

const PORT = 3101
const BASE_URL = `http://localhost:${PORT}`
const isCI = Boolean(process.env.CI)
const stack = localStack()

// Runs the production build (`next build` first) against the local Supabase stack with the demo
// seed. One worker: the journeys share the demo accounts and each enrols an authenticator once.
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.ts',
  globalSetup: './e2e/global-setup.ts',
  fullyParallel: false,
  workers: 1,
  forbidOnly: isCI,
  retries: 0,
  reporter: isCI ? [['html', { open: 'never' }], ['list']] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: BASE_URL,
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: `pnpm exec next start --port ${PORT}`,
      url: `${BASE_URL}/sign-in`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ADMIN_SITE_URL: BASE_URL,
        SUPABASE_URL: stack.apiUrl,
        SUPABASE_PUBLISHABLE_KEY: stack.publishableKey,
        SUPABASE_SERVICE_ROLE_KEY: stack.serviceRoleKey,
      },
    },
    {
      // The public website with the member portal switched on, for the membership journey.
      // Built by `pnpm test:e2e:admin` with NEXT_PUBLIC_SITE_URL=http://localhost:3100.
      command: `pnpm exec next start --port ${WEB_PORT}`,
      cwd: '../web',
      url: `${WEB_URL}/en`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        MEMBER_PORTAL_ENABLED: 'true',
        SUPABASE_URL: stack.apiUrl,
        SUPABASE_PUBLISHABLE_KEY: stack.publishableKey,
        SUPABASE_SERVICE_ROLE_KEY: stack.serviceRoleKey,
        // A fresh key each run: nothing to commit, and the counters start over anyway.
        RATE_LIMIT_SECRET: randomBytes(32).toString('hex'),
      },
    },
  ],
})
