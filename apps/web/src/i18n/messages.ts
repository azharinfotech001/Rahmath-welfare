import type { Locale } from '@rahmath/shared/i18n'
import en from '@rahmath/shared/messages/en.json'
import te from '@rahmath/shared/messages/te.json'
import ur from '@rahmath/shared/messages/ur.json'

export type Messages = typeof en

/** Static imports, so the bundler sees every catalog; catalog parity is tested in packages/shared. */
export const MESSAGES: Readonly<Record<Locale, Messages>> = { en, ur, te }
