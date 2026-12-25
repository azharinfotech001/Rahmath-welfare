import createMiddleware from 'next-intl/middleware'
import { NextRequest, NextResponse } from 'next/server'
import { getEnvironment } from './env.ts'
import { routing } from './i18n/routing.ts'
import { getPortalEnvironment } from './portal/env.ts'
import { isCardImagePath, isPortalPath, isVerifyPath } from './portal/paths.ts'
import { readSession, type RequestSession } from './portal/session.ts'
import { isKnownPath, ROUTES } from './site/routes.ts'
import { buildContentSecurityPolicy, createNonce } from '@rahmath/shared/security'

const handleI18nRouting = createMiddleware(routing)

/** Pages that show or change a member's own details: never cached, never indexed. */
const PRIVATE_HEADERS: Readonly<Record<string, string>> = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
}

/**
 * Every page gets a fresh CSP nonce. Next.js reads it from the request's
 * Content-Security-Policy header and adds it to its own scripts; the browser enforces the
 * same policy from the response header. next-intl forwards the request headers it is given.
 *
 * The member portal (ADR-0009) is off unless MEMBER_PORTAL_ENABLED is "true": its pages and
 * the card check then answer 404. When it is on, portal pages refresh the session first and
 * send anyone signed out to the login page in their language.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const pathname = request.nextUrl.pathname
  const portal = getPortalEnvironment()
  const isPortal = isPortalPath(pathname)
  const isMemberArea = isPortal || isVerifyPath(pathname)
  const needsSession = portal.enabled && (isPortal || isLoginPath(pathname))
  const session = needsSession ? await readSession(request, portal) : null
  const isCardImage = isCardImagePath(pathname)
  if (session && isPortal && !session.isSignedIn) {
    // The card image is fetched and downloaded as a file: a redirect would save the login page
    // as the card. A form submission goes on to its action, whose own check sends the member
    // to log in; redirecting it here would resend the whole form (a 5 MB file) to that page.
    if (isCardImage) {
      return withSession(new NextResponse(null, { status: 401, headers: PRIVATE_HEADERS }), session)
    }
    if (!request.headers.has('next-action')) {
      const login = NextResponse.redirect(new URL(loginPathFor(pathname), request.url))
      return withSession(login, session)
    }
  }

  const nonce = createNonce()
  const policy = buildContentSecurityPolicy(nonce, {
    isDevelopment: process.env.NODE_ENV === 'development',
    isHttps: getEnvironment().siteUrl.startsWith('https:'),
  })
  // Built after readSession, which writes refreshed cookies onto the request.
  const headers = new Headers(request.headers)
  headers.set('Content-Security-Policy', policy)
  const routed = handleI18nRouting(new NextRequest(request, { headers }))
  const isKnown = isKnownPath(pathname) || (portal.enabled && isMemberArea)
  const response = routed.status < 300 && !isKnown ? renderNotFound(routed, request) : routed
  // The card image route sends its own policy (`default-src 'none'; sandbox`), which this page
  // policy would replace.
  if (!isCardImage) {
    response.headers.set('Content-Security-Policy', policy)
  }
  if (isMemberArea) {
    for (const [name, value] of Object.entries(PRIVATE_HEADERS)) {
      response.headers.set(name, value)
    }
  }
  return session ? withSession(response, session) : response
}

function isLoginPath(pathname: string): boolean {
  return pathname.endsWith(ROUTES.login) && isKnownPath(pathname)
}

/** The login page in the language of the portal path asked for. */
function loginPathFor(pathname: string): string {
  const locale = pathname.split('/')[1]
  return `/${locale}${ROUTES.login}`
}

function withSession(response: NextResponse, session: RequestSession): NextResponse {
  for (const { name, value, options } of session.cookies) {
    response.cookies.set(name, value, options)
  }
  for (const [name, value] of Object.entries(session.headers)) {
    response.headers.set(name, value)
  }
  return response
}

/**
 * Unknown paths are served by [locale]/[...rest] with a 404 status. Calling notFound() there
 * would leave the server-rendered HTML empty under this dynamic root layout, so the proxy
 * sets the status instead. The routed headers carry the CSP and locale to Next.js.
 */
function renderNotFound(routed: NextResponse, request: NextRequest): NextResponse {
  return NextResponse.rewrite(request.nextUrl, { status: 404, headers: routed.headers })
}

export const config = {
  // Everything except Next.js assets and real files. Any other path, even one with a dot,
  // gets locale handling and the CSP. Add new public/ files here.
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico$|robots\\.txt$|sitemap\\.xml$|icon\\.svg$|opengraph-image).*)',
  ],
}
