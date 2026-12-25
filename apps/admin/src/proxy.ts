import { buildContentSecurityPolicy, createNonce } from '@rahmath/shared/security'
import { NextResponse, type NextRequest } from 'next/server'
import { decideAccess } from './auth/access.ts'
import { getEnvironment } from './env.ts'
import { readSession } from './supabase/session.ts'

/**
 * Member documents (src/app/documents/[documentId]/route.ts) are uploaded files, not pages: the
 * route sends its own stricter policy (`default-src 'none'`), which the page policy would replace.
 */
const OWN_POLICY_PATH = /^\/documents\/[^/]+$/

/**
 * Every request: refresh the Supabase session, decide from its assurance level whether the
 * page may open (src/auth/access.ts), and attach a fresh CSP nonce. Pages check again on the
 * server and the database checks a third time, so this is never the only gate.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  const environment = getEnvironment()
  const nonce = createNonce()
  const policy = buildContentSecurityPolicy(nonce, {
    isDevelopment: process.env.NODE_ENV === 'development',
    isHttps: environment.isHttps,
  })
  const session = await readSession(request, environment)
  const decision = decideAccess(request.nextUrl.pathname, session.level)

  const keepsOwnPolicy = OWN_POLICY_PATH.test(request.nextUrl.pathname)
  let response: NextResponse
  if (decision.kind === 'redirect') {
    response = NextResponse.redirect(new URL(decision.location, request.url), 303)
  } else if (keepsOwnPolicy) {
    response = NextResponse.next()
  } else {
    const headers = new Headers(request.headers)
    headers.set('Content-Security-Policy', policy)
    response = NextResponse.next({ request: { headers } })
  }

  for (const { name, value, options } of session.cookies) {
    response.cookies.set(name, value, options)
  }
  for (const [name, value] of Object.entries(session.headers)) {
    response.headers.set(name, value)
  }
  if (decision.kind === 'redirect' || !keepsOwnPolicy) {
    response.headers.set('Content-Security-Policy', policy)
  }
  return response
}

export const config = {
  // Everything except Next.js assets and the files the browser fetches on its own.
  matcher: ['/((?!_next/static|_next/image|favicon\\.ico$|robots\\.txt$|icon\\.svg$).*)'],
}
