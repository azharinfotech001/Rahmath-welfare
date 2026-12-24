import { defineConfig } from 'vitest/config'

// Money code carries the highest coverage bar in the repository (ADR-0001).
const MONEY_COVERAGE_THRESHOLD = 100

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/index.ts'],
      thresholds: {
        lines: MONEY_COVERAGE_THRESHOLD,
        branches: MONEY_COVERAGE_THRESHOLD,
        functions: MONEY_COVERAGE_THRESHOLD,
        statements: MONEY_COVERAGE_THRESHOLD,
      },
    },
  },
})
