import type { SupabaseClient } from '@supabase/supabase-js'
import type { AssuranceLevels } from './access.ts'

/** The two auth calls this needs, so tests can supply them. */
export type AssuranceClient = {
  readonly auth: {
    readonly getClaims: SupabaseClient['auth']['getClaims']
    readonly mfa: { readonly listFactors: SupabaseClient['auth']['mfa']['listFactors'] }
  }
}

export type AssuranceResult =
  | { readonly ok: true; readonly levels: AssuranceLevels }
  | { readonly ok: false; readonly error: unknown }

const LEVELS = new Set(['aal1', 'aal2'])

/**
 * The session's assurance levels from verified sources only. `getAuthenticatorAssuranceLevel()`
 * without a token reads the level and the factor list from the session cookie unchecked, so an
 * edited cookie could hide a factor and skip the authenticator step. Here the level comes from
 * the signature-checked token (getClaims) and the factors from the auth server (listFactors
 * calls getUser). Any failure is returned as an error, never as "no step needed".
 */
export async function verifiedAssuranceLevels(supabase: AssuranceClient): Promise<AssuranceResult> {
  const claims = await supabase.auth.getClaims()
  if (claims.error || !claims.data) {
    return { ok: false, error: claims.error ?? new Error('No session') }
  }
  const factors = await supabase.auth.mfa.listFactors()
  if (factors.error) {
    return { ok: false, error: factors.error }
  }
  const aal = claims.data.claims.aal
  const currentLevel = typeof aal === 'string' && LEVELS.has(aal) ? aal : null
  // Any verified factor counts, as in the database (private.has_any_role), not only TOTP.
  const hasVerifiedFactor = factors.data.all.some((factor) => factor.status === 'verified')
  return {
    ok: true,
    levels: { currentLevel, nextLevel: hasVerifiedFactor ? 'aal2' : currentLevel },
  }
}
