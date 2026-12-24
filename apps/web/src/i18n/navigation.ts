import { createNavigation } from 'next-intl/navigation'
import { routing } from './routing.ts'

/** Locale-aware Link and pathname helpers; pathnames exclude the locale prefix. */
export const { Link, usePathname, getPathname } = createNavigation(routing)
