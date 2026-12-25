import 'server-only'
import { STAFF_ROLES, type StaffRole } from '@rahmath/shared/validation'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { logServerError } from '../log.ts'
import { createClient, type AdminSupabase } from '../supabase/server.ts'
import { MFA_PATH, SIGN_IN_PATH } from './access.ts'

export interface StaffContext {
  readonly userId: string
  readonly fullName: string
  readonly designation: string | null
  readonly isActive: boolean
  /** Roles that count: none at all while the staff profile is inactive (as in the database). */
  readonly roles: readonly StaffRole[]
}

export interface SignedInStaff {
  readonly supabase: AdminSupabase
  /** Null when the account has no staff profile (an invited person not yet set up, or a member). */
  readonly staff: StaffContext | null
}

/** Roles that may read the staff list and super admin requests (docs/security/role-matrix.md). */
export const STAFF_DIRECTORY_ROLES: readonly StaffRole[] = [
  'super_admin',
  'society_admin',
  'auditor',
]

export const hasAnyRole = (staff: StaffContext | null, roles: readonly StaffRole[]): boolean =>
  staff !== null && staff.roles.some((role) => roles.includes(role))

/**
 * The signed-in person at aal2, with their own staff profile and roles. Redirects anyone below
 * aal2, so every staff page checks this on the server as well as in the proxy. Cached per
 * request, so the layout and the page share one lookup.
 */
export const requireAal2 = cache(async (): Promise<SignedInStaff> => {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  if (error) {
    // No session gives no error, so this is a real failure; the person is sent to sign in.
    logServerError('staff session check', error)
  }
  const claims = error ? undefined : data?.claims
  if (!claims) {
    redirect(SIGN_IN_PATH)
  }
  if (claims.aal !== 'aal2') {
    redirect(MFA_PATH)
  }
  const userId = claims.sub
  const [profile, roles] = await Promise.all([
    supabase
      .from('staff_profiles')
      .select('full_name, designation, is_active')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase.from('user_roles').select('role').eq('user_id', userId).is('revoked_at', null),
  ])
  if (profile.error || roles.error) {
    throw new Error('Could not load the signed-in staff profile', {
      cause: profile.error ?? roles.error,
    })
  }
  if (!profile.data) {
    return { supabase, staff: null }
  }
  const held = new Set(roles.data.map((row) => row.role))
  return {
    supabase,
    staff: {
      userId,
      fullName: profile.data.full_name,
      designation: profile.data.designation,
      isActive: profile.data.is_active,
      roles: profile.data.is_active ? STAFF_ROLES.filter((role) => held.has(role)) : [],
    },
  }
})
