import createMiddleware from 'next-intl/middleware'
import { NextRequest, NextResponse } from 'next/server'
import { getEnvironment } from './env.ts'
import { routing } from './i18n/routing.ts'
import { isKnownPath } from './site/routes.ts'
import { buildContentSecurityPolicy, createNonce } from '@rahmath/shared/security'

const handleI18nRouting = createMiddleware(routing)

/**
 * Every page gets a fresh CSP nonce. Next.js reads it from the request's
 * Content-Security-Policy header and adds it to its own scripts; the browser enforces the
 * same policy from the response header. next-intl forwards the request headers it is given.
 */
export function proxy(request: NextRequest): NextResponse {
  const nonce = createNonce()
  const policy = buildContentSecurityPolicy(nonce, {
    isDevelopment: process.env.NODE_ENV === 'development',
    isHttps: getEnvironment().siteUrl.startsWith('https:'),
  })
  const headers = new Headers(request.headers)
  headers.set('Content-Security-Policy', policy)
  const routed = handleI18nRouting(new NextRequest(request, { headers }))
  const response = isUnknownPage(routed, request) ? renderNotFound(routed, request) : routed
  response.headers.set('Content-Security-Policy', policy)
  return response
}

/** next-intl let the request through (no redirect), but it names none of the 42 pages. */
function isUnknownPage(routed: NextResponse, request: NextRequest): boolean {
  return routed.status < 300 && !isKnownPath(request.nextUrl.pathname)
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
