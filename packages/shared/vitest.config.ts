import { defineConfig } from 'vitest/config'

const COVERAGE_THRESHOLD = 90

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // database/types.ts is generated from the schema by `pnpm db:types`; CI checks it for drift.
      exclude: ['src/**/*.test.ts', 'src/**/index.ts', 'src/database/types.ts'],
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
