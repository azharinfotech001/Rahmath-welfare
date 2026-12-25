import 'server-only'
import type { Database } from '@rahmath/shared/database'
import { createServerClient } from '@supabase/ssr'
import type { SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { getEnvironment } from '../env.ts'

export type AdminSupabase = SupabaseClient<Database>

/**
 * Supabase as the signed-in staff member, for Server Components and Server Actions. RLS and
 * the database functions decide what it can read and change. The session lives in cookies
 * that scripts cannot read: no code in the browser ever needs the tokens.
 */
export async function createClient(): Promise<AdminSupabase> {
  const environment = getEnvironment()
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
          // session on every request, and Server Actions (which can set cookies) never get here.
        }
      },
    },
  })
}
