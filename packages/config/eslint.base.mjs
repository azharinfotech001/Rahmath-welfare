import js from '@eslint/js'
import { defineConfig } from 'eslint/config'
import tseslint from 'typescript-eslint'

const MONEY_MESSAGE =
  'Money is integer paise (ADR-0002). Use @rahmath/money instead of floating-point parsing or rounding.'

/** Shared ESLint flat config for every TypeScript package in the monorepo. */
export const baseConfig = defineConfig(
  { ignores: ['**/dist/**', '**/.next/**', '**/coverage/**', '**/playwright-report/**'] },
  js.configs.recommended,
  tseslint.configs.strict,
  {
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-restricted-globals': ['error', { name: 'parseFloat', message: MONEY_MESSAGE }],
      'no-restricted-properties': [
        'error',
        { object: 'Number', property: 'parseFloat', message: MONEY_MESSAGE },
        { object: 'globalThis', property: 'parseFloat', message: MONEY_MESSAGE },
        { object: 'window', property: 'parseFloat', message: MONEY_MESSAGE },
        { property: 'toFixed', message: MONEY_MESSAGE },
        { property: 'toPrecision', message: MONEY_MESSAGE },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "TSAsExpression[typeAnnotation.typeName.name='Paise'], TSTypeAssertion[typeAnnotation.typeName.name='Paise']",
          message: 'Do not cast to Paise; validate with toPaise() or parseINR() (ADR-0002).',
        },
      ],
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
)

export default baseConfig
