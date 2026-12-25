import { LOCALES, type Locale } from '@rahmath/shared/i18n'

/** The member portal's pages (ADR-0009). Each needs a signed-in member; the proxy checks. */
export const PORTAL_ROUTES = {
  home: '/portal',
  application: '/portal/application',
  documents: '/portal/documents',
  declaration: '/portal/declaration',
  card: '/portal/card',
  cardImage: '/portal/card/image',
} as const

export type PortalRouteKey = keyof typeof PORTAL_ROUTES

export function portalPath(locale: Locale, key: PortalRouteKey): string {
  return `/${locale}${PORTAL_ROUTES[key]}`
}

const PORTAL_PATHS: ReadonlySet<string> = new Set(
  LOCALES.flatMap((locale) =>
    (Object.keys(PORTAL_ROUTES) as PortalRouteKey[]).map((key) => portalPath(locale, key)),
  ),
)

export function isPortalPath(pathname: string): boolean {
  return PORTAL_PATHS.has(pathname)
}

const CARD_IMAGE_PATHS: ReadonlySet<string> = new Set(
  LOCALES.map((locale) => portalPath(locale, 'cardImage')),
)

/** The member's card as an image: a file, not a page, with its own stricter policy. */
export function isCardImagePath(pathname: string): boolean {
  return CARD_IMAGE_PATHS.has(pathname)
}

/** Card tokens are 16 random bytes in lower-case hex (private.member_cards). */
const TOKEN_PATTERN = /^[0-9a-f]{32}$/
const VERIFY_PATTERN = new RegExp(`^/(?:${LOCALES.join('|')})/verify/([0-9a-f]{32})$`)

/** The public page a card's QR code opens. It shows only what S14 allows. */
export function verifyPath(locale: Locale, token: string): string {
  return `/${locale}/verify/${token}`
}

export function isVerifyPath(pathname: string): boolean {
  return VERIFY_PATTERN.test(pathname)
}

export function verifyTokenOf(value: string): string | null {
  return TOKEN_PATTERN.test(value) ? value : null
}
