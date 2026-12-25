import { defineConfig } from 'vitest/config'

const COVERAGE_THRESHOLD = 90

// Unit tests cover the logic modules and the fail-closed paths of the session checks and the
// security-sensitive server actions. Pages, forms and the full journeys are covered by the
// Playwright suite in e2e/, which runs against the local Supabase stack.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'e2e/support/**/*.test.ts'],
    server: { deps: { inline: ['next-intl'] } },
    coverage: {
      provider: 'v8',
      include: [
        'src/env.ts',
        'src/proxy.ts',
        'src/auth/access.ts',
        'src/auth/errors.ts',
        'src/forms/**/*.ts',
        'src/i18n/locale.ts',
        'src/log.ts',
        'src/staff/directory.ts',
        'src/membership/rules.ts',
        'src/app/mfa/state.ts',
        'src/app/auth/confirm/token.ts',
        'src/auth/assurance.ts',
        'src/staff/invitation.ts',
        'src/supabase/session.ts',
        'src/auth/staff.ts',
        'src/app/(staff)/staff/invite/actions.ts',
        'src/app/set-password/actions.ts',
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
