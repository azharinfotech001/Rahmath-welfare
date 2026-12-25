import 'server-only'
import type { Database } from '@rahmath/shared/database'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getEnvironment } from '../env.ts'

/**
 * The service-role client. It bypasses RLS, so it is used for exactly two things, each only
 * after the caller has been checked as the signed-in staff member at aal2:
 * - sending a staff invitation (Supabase Auth's admin API), for an active super admin; the
 *   staff profile is then created as the caller by public.create_staff_profile(), which checks
 *   again;
 * - reading a member document from storage, at the path public.log_document_access() returned
 *   after recording the access as the caller (src/app/documents/[documentId]/route.ts).
 * `server-only` stops this module from ever being bundled for the browser.
 */
export function createServiceClient(): SupabaseClient<Database> {
  return createClient<Database>(getEnvironment().supabaseUrl, getServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

/**
 * The service-role key, read only here: this module is server-only, so the key can never be
 * bundled for the browser, and it stays out of AdminEnvironment so nothing passes it around.
 */
export function getServiceRoleKey(): string {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY is required to invite staff and open member documents. See apps/admin/.env.example.',
    )
  }
  return key
}
