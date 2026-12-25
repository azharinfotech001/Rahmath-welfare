import 'server-only'
import type { Database } from '@rahmath/shared/database'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { requirePortal } from './supabase.ts'

/**
 * The service-role client. It bypasses RLS, so it does exactly four things, each limited by a
 * database function or after the member's own call has already been checked (ADR-0009):
 * - store an upload at the path add_application_document returned, then confirm it
 *   (public.confirm_document_upload, service role only);
 * - remove the stored file of a document the member removed;
 * - check a card for the public QR page (public.verify_member_card, rate-limited).
 * - count sign-in, upload and save attempts (public.allow_portal_action, keyed hashes only).
 * `server-only` keeps this module, and the key, out of every browser bundle.
 */
export function createServiceClient(): SupabaseClient<Database> {
  return createClient<Database>(requirePortal().supabaseUrl, getServiceRoleKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

/** Read only here, so nothing else can pass the key around. */
export function getServiceRoleKey(): string {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY is required by the member portal. See apps/web/.env.example.',
    )
  }
  return key
}
