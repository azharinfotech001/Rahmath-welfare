'use client'

import { useTranslations } from 'next-intl'

/** next-intl's translator, seen with plain string keys (they are only known at run time here). */
type RuntimeTranslate = {
  (key: string, values?: Record<string, string>): string
  has(key: string): boolean
}

const FALLBACK_KEY = 'admin.errors.unexpected'

/**
 * Translates a message key that arrived at run time (from a server action or a zod schema).
 * An unknown key shows the generic error rather than the raw key.
 */
export function useMessage(): (key: string, values?: Readonly<Record<string, string>>) => string {
  const t = useTranslations() as unknown as RuntimeTranslate
  return (key, values) => (t.has(key) ? t(key, values && { ...values }) : t(FALLBACK_KEY))
}
