import { defineConfig } from 'vitest/config'

const COVERAGE_THRESHOLD = 90

// Unit tests cover the logic modules. Pages and components are covered by the Playwright
// suite in e2e/, which renders them in a real browser in all three languages.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    // next-intl imports "next/server" without an extension, which Node's ESM loader rejects.
    server: { deps: { inline: ['next-intl'] } },
    coverage: {
      provider: 'v8',
      include: [
        'src/env.ts',
        'src/proxy.ts',
        'src/i18n/locale.ts',
        'src/security/**/*.ts',
        'src/site/**/*.ts',
        'src/content/**/*.ts',
        // The portal's logic. Its pages, actions and Supabase clients are covered end to end.
        'src/portal/card.ts',
        'src/portal/env.ts',
        'src/portal/errors.ts',
        'src/portal/forms.ts',
        'src/portal/paths.ts',
        'src/portal/session.ts',
        'src/portal/upload.ts',
      ],
      exclude: ['src/**/*.test.ts'],
      thresholds: {
        perFile: true,
        lines: COVERAGE_THRESHOLD,
        branches: COVERAGE_THRESHOLD,
        functions: COVERAGE_THRESHOLD,
        statements: COVERAGE_THRESHOLD,
      },
    },
  },
})
