import { defineConfig, devices } from '@playwright/test'

const PORT = 3100
const BASE_URL = `http://localhost:${PORT}`
const isCI = Boolean(process.env.CI)

// Runs against the production build (`next build` first), on an affordable-Android-sized
// phone and on a desktop browser.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['html', { open: 'never' }], ['list']] : 'list',
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'mobile', use: { ...devices['Pixel 7'], viewport: { width: 360, height: 800 } } },
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    // Build first with NEXT_PUBLIC_SITE_URL=http://localhost:3100 (CI sets it globally).
    command: `pnpm exec next start --port ${PORT}`,
    url: `${BASE_URL}/en`,
    reuseExistingServer: !isCI,
    timeout: 60_000,
  },
})
