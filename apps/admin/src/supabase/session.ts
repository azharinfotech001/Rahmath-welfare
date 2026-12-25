import type { Database } from '@rahmath/shared/database'
import { createServerClient } from '@supabase/ssr'
import type { NextRequest } from 'next/server'
import type { SessionLevel } from '../auth/access.ts'
import type { AdminEnvironment } from '../env.ts'
import { logServerError } from '../log.ts'

export interface CookieToSet {
  readonly name: string
  readonly value: string
  readonly options: Readonly<Record<string, unknown>>
}

export interface RequestSession {
  readonly level: SessionLevel
  /** Refreshed auth cookies, to send back with whatever response the proxy returns. */
  readonly cookies: readonly CookieToSet[]
  /** Cache headers Supabase asks for whenever it sets auth cookies. */
  readonly headers: Readonly<Record<string, string>>
}

/**
 * Refreshes the session if its access token has expired and reads its assurance level from
 * the verified token (getClaims checks the signature, unlike getSession). Refreshed cookies are
 * also written onto the request, so the page rendered next sees the new session.
 */
export async function readSession(
  request: NextRequest,
  environment: AdminEnvironment,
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
    // No session gives no error, so this is a real failure (an outage, a bad token). The person
    // is still treated as signed out.
    logServerError('proxy session check', error)
  }
  const aal = error ? undefined : data?.claims.aal
  const level: SessionLevel = aal === 'aal2' ? 'aal2' : aal === 'aal1' ? 'aal1' : 'anonymous'
  return { level, cookies: refreshed, headers: cacheHeaders }
}
