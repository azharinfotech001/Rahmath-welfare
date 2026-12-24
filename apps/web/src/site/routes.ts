import { LOCALES, type Locale } from '@rahmath/shared/i18n'

/** The public routes of spec section 2, application A. Keys name the message namespaces. */
export const ROUTES = {
  home: '/',
  about: '/about',
  mission: '/mission',
  bilaSudiQarz: '/bila-sudi-qarz',
  membership: '/membership',
  welfarePrograms: '/welfare-programs',
  donations: '/donations',
  announcements: '/announcements',
  faq: '/faq',
  contact: '/contact',
  login: '/login',
  register: '/register',
  privacy: '/privacy',
  terms: '/terms',
} as const

export type RouteKey = keyof typeof ROUTES

export const ROUTE_KEYS = Object.keys(ROUTES) as readonly RouteKey[]

export const PRIMARY_NAV: readonly RouteKey[] = [
  'about',
  'mission',
  'bilaSudiQarz',
  'membership',
  'welfarePrograms',
  'donations',
  'announcements',
  'faq',
  'contact',
]

export const FOOTER_LEGAL_NAV: readonly RouteKey[] = ['privacy', 'terms']

/** The path of a route in a language: `/en` for the home page, `/ur/about` otherwise. */
export function routePath(locale: Locale, key: RouteKey): string {
  const path = ROUTES[key]
  return path === '/' ? `/${locale}` : `/${locale}${path}`
}

const KNOWN_PATHS: ReadonlySet<string> = new Set(
  LOCALES.flatMap((locale) => ROUTE_KEYS.map((key) => routePath(locale, key))),
)

/** Whether a pathname is one of the 42 public pages, exactly as routePath spells it. */
export function isKnownPath(pathname: string): boolean {
  return KNOWN_PATHS.has(pathname)
}
