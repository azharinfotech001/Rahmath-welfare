import 'server-only'
import { STAFF_ROLES } from '@rahmath/shared/validation'
import type { AdminSupabase } from '../supabase/server.ts'
import {
  buildRequestViews,
  buildStaffDirectory,
  type RequestViews,
  type StaffMember,
} from './directory.ts'

/**
 * Reads for the staff pages, as the signed-in staff member: RLS decides what comes back. A
 * failure throws, so the page shows its error state; Next.js logs the cause on the server.
 */

/** A society's staff fits well within this; beyond it the page says the list is cut short. */
export const MAX_STAFF_ROWS = 500
export const MAX_REQUEST_ROWS = 200
/**
 * The API returns at most this many rows per request (`max_rows` in supabase/config.jsonc).
 * Live role grants are fetched in one request, so a full page means some may be missing.
 */
const API_MAX_ROWS = 1000

export interface Listing<T> {
  readonly items: T
  /** True when there were more rows than the page shows. */
  readonly isTruncated: boolean
}

const PROFILE_COLUMNS = 'user_id, full_name, designation, is_active, created_at'
const ROLE_COLUMNS = 'user_id, role, granted_at'

function failed(what: string, cause: unknown): Error {
  return new Error(`Could not load ${what}`, { cause })
}

export async function loadStaffDirectory(
  supabase: AdminSupabase,
): Promise<Listing<readonly StaffMember[]>> {
  const [profiles, roles] = await Promise.all([
    supabase
      .from('staff_profiles')
      .select(PROFILE_COLUMNS)
      .order('full_name')
      .order('user_id')
      .limit(MAX_STAFF_ROWS + 1),
    supabase.from('user_roles').select(ROLE_COLUMNS).is('revoked_at', null).limit(API_MAX_ROWS),
  ])
  if (profiles.error || roles.error) {
    throw failed('the staff list', profiles.error ?? roles.error)
  }
  return {
    items: buildStaffDirectory(profiles.data.slice(0, MAX_STAFF_ROWS), roles.data),
    isTruncated: profiles.data.length > MAX_STAFF_ROWS || roles.data.length >= API_MAX_ROWS,
  }
}

/** One staff member with their current roles, or null when there is none the viewer can read. */
export async function loadStaffMember(
  supabase: AdminSupabase,
  userId: string,
): Promise<StaffMember | null> {
  const [profile, roles] = await Promise.all([
    supabase.from('staff_profiles').select(PROFILE_COLUMNS).eq('user_id', userId).maybeSingle(),
    supabase
      .from('user_roles')
      .select(ROLE_COLUMNS)
      .eq('user_id', userId)
      .is('revoked_at', null)
      .limit(STAFF_ROLES.length),
  ])
  if (profile.error || roles.error) {
    throw failed('the staff member', profile.error ?? roles.error)
  }
  if (!profile.data) {
    return null
  }
  return buildStaffDirectory([profile.data], roles.data)[0] ?? null
}

export async function loadSuperAdminRequests(
  supabase: AdminSupabase,
): Promise<Listing<RequestViews>> {
  const requests = await supabase
    .from('super_admin_change_requests')
    .select(
      'id, target_user, change, reason, requested_at, requested_by, status, decided_at, decided_by, decision_reason',
    )
    .order('requested_at', { ascending: false })
    .order('id')
    .limit(MAX_REQUEST_ROWS + 1)
  if (requests.error) {
    throw failed('the super admin requests', requests.error)
  }
  const shown = requests.data.slice(0, MAX_REQUEST_ROWS)
  const people = [
    ...new Set(
      shown.flatMap((row) =>
        [row.target_user, row.requested_by, row.decided_by].filter(
          (id): id is string => id !== null,
        ),
      ),
    ),
  ]
  const names = new Map<string, string>()
  if (people.length > 0) {
    const profiles = await supabase
      .from('staff_profiles')
      .select('user_id, full_name')
      .in('user_id', people)
    if (profiles.error) {
      throw failed('the names on super admin requests', profiles.error)
    }
    for (const row of profiles.data) {
      names.set(row.user_id, row.full_name)
    }
  }
  return {
    items: buildRequestViews(shown, names),
    isTruncated: requests.data.length > MAX_REQUEST_ROWS,
  }
}
