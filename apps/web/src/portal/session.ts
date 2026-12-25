import type { Database } from '@rahmath/shared/database'
import { createServerClient } from '@supabase/ssr'
import type { NextRequest } from 'next/server'
import type { EnabledPortal } from './supabase.ts'
import { logServerError } from './log.ts'

export interface CookieToSet {
  readonly name: string
  readonly value: string
  readonly options: Readonly<Record<string, unknown>>
}

export interface RequestSession {
  readonly isSignedIn: boolean
  /** Refreshed auth cookies, to send back with whatever response the proxy returns. */
  readonly cookies: readonly CookieToSet[]
  /** Cache headers Supabase asks for whenever it sets auth cookies. */
  readonly headers: Readonly<Record<string, string>>
}

/**
 * Refreshes the member's session if its access token has expired, and checks the token's
 * signature (getClaims, unlike getSession). Refreshed cookies are also written onto the
 * request, so the page rendered next sees the new session.
 */
export async function readSession(
  request: NextRequest,
  environment: EnabledPortal,
): Promise<RequestSession> {
  let refreshed: CookieToSet[] = []
  let cacheHeaders: Record<string, string> = {}
  const supabase = createServerClient<Database>(
    environment.supabaseUrl,
    environment.publishableKey,
    {
      cookieOptions: { httpOnly: true, sameSite: 'lax', secure: environment.isHttps, path: '/' },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet, headers) => {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value)
          }
          refreshed = cookiesToSet.map(({ name, value, options }) => ({ name, value, options }))
          cacheHeaders = { ...headers }
        },
      },
    },
  )
  const { data, error } = await supabase.auth.getClaims()
  if (error) {
    // No session gives no error, so this is a real failure; the member is treated as signed out.
    logServerError('proxy session check', error)
  }
  const isSignedIn = !error && typeof data?.claims.sub === 'string'
  return { isSignedIn, cookies: refreshed, headers: cacheHeaders }
}
