import 'server-only'
import type { Database } from '@rahmath/shared/database'
import { createServerClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { getPortalEnvironment, type PortalEnvironment } from './env.ts'

export type MemberSupabase = SupabaseClient<Database>
export type EnabledPortal = Extract<PortalEnvironment, { enabled: true }>

/** The portal's settings, or a 404 while it is switched off (MEMBER_PORTAL_ENABLED). */
export function requirePortal(): EnabledPortal {
  const environment = getPortalEnvironment()
  if (!environment.enabled) {
    notFound()
  }
  return environment
}

/**
 * Supabase as the signed-in member, for Server Components and Server Actions. RLS and the
 * membership functions decide what it can read and change. The session lives in httpOnly
 * cookies: nothing in the browser ever holds the tokens (ADR-0009).
 */
export async function createClient(): Promise<MemberSupabase> {
  const environment = requirePortal()
  const store = await cookies()
  return createServerClient<Database>(environment.supabaseUrl, environment.publishableKey, {
    cookieOptions: { httpOnly: true, sameSite: 'lax', secure: environment.isHttps, path: '/' },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options } of cookiesToSet) {
            store.set(name, value, options)
          }
        } catch {
          // Server Components cannot set cookies. Nothing is lost: src/proxy.ts refreshes the
          // session on portal pages, and Server Actions (which can set cookies) never get here.
        }
      },
    },
  })
}
