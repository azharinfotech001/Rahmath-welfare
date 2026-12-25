/**
 * Who may open which page, decided from the session's assurance level alone. Staff pages need
 * aal2 (password plus authenticator code); the database applies the same rule to every query,
 * so this is the first of two checks, not the only one.
 */
export type SessionLevel = 'anonymous' | 'aal1' | 'aal2'

export type AccessDecision =
  { readonly kind: 'allow' } | { readonly kind: 'redirect'; readonly location: string }

export const HOME_PATH = '/'
export const SIGN_IN_PATH = '/sign-in'
export const MFA_PATH = '/mfa'
export const SET_PASSWORD_PATH = '/set-password'
export const CONFIRM_PATH = '/auth/confirm'

/** Open without a session: signing in, and the page an invitation link opens. */
const PUBLIC_PATHS = [SIGN_IN_PATH, CONFIRM_PATH] as const
/** Open with a password-only session: the authenticator step and choosing a first password. */
const SESSION_PATHS = [MFA_PATH, SET_PASSWORD_PATH] as const
/** Pages that make no sense once the authenticator step is done. */
const BEFORE_MFA_PATHS = [SIGN_IN_PATH, MFA_PATH] as const

const MAX_NEXT_PATH_LENGTH = 200
const NEXT_PATH = /^\/[A-Za-z0-9/_-]*$/

const isUnder = (path: string, prefixes: readonly string[]): boolean =>
  prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))

const allow: AccessDecision = { kind: 'allow' }

function redirect(location: string, next?: string): AccessDecision {
  if (!next || next === HOME_PATH) {
    return { kind: 'redirect', location }
  }
  return { kind: 'redirect', location: `${location}?next=${encodeURIComponent(next)}` }
}

export function decideAccess(path: string, level: SessionLevel): AccessDecision {
  if (level === 'aal2') {
    return isUnder(path, BEFORE_MFA_PATHS) ? redirect(HOME_PATH) : allow
  }
  if (isUnder(path, PUBLIC_PATHS)) {
    return allow
  }
  if (isUnder(path, SESSION_PATHS)) {
    return level === 'aal1' ? allow : redirect(SIGN_IN_PATH)
  }
  return level === 'aal1' ? redirect(MFA_PATH, path) : redirect(SIGN_IN_PATH, path)
}

/**
 * The page to return to after signing in, from the ?next= parameter. Only a plain path on this
 * site is accepted, so the parameter cannot send anyone to another site (open redirect).
 */
export function safeNextPath(candidate: string | null | undefined): string {
  if (
    !candidate ||
    candidate.length > MAX_NEXT_PATH_LENGTH ||
    !NEXT_PATH.test(candidate) ||
    candidate.startsWith('//') ||
    isUnder(candidate, BEFORE_MFA_PATHS)
  ) {
    return HOME_PATH
  }
  return candidate
}

export interface AssuranceLevels {
  readonly currentLevel: string | null
  readonly nextLevel: string | null
}

/**
 * True when the account has a verified authenticator that this session has not used yet. Such a
 * session may not change the password: a stolen password alone must not be able to replace it.
 */
export const needsAuthenticatorStep = ({ currentLevel, nextLevel }: AssuranceLevels): boolean =>
  nextLevel === 'aal2' && currentLevel !== 'aal2'

/** `path` with a ?next= return path, if the candidate is safe and not the home page. */
export function pathWithNext(path: string, candidate: string | null | undefined): string {
  const next = safeNextPath(candidate)
  return next === HOME_PATH ? path : `${path}?next=${encodeURIComponent(next)}`
}
