import { baseConfig } from '@rahmath/config/eslint'
import nextVitals from 'eslint-config-next/core-web-vitals'
import { defineConfig, globalIgnores } from 'eslint/config'

// Next's rules first, so the shared TypeScript parser and rules from baseConfig take precedence.
export default defineConfig([
  ...nextVitals,
  ...baseConfig,
  globalIgnores(['.next/**', 'next-env.d.ts', 'playwright-report/**', 'test-results/**']),
])
