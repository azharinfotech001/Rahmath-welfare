/** The token hash in an invitation link: letters, digits, '-' and '_' only. */
export const TOKEN_HASH = /^[A-Za-z0-9_-]{16,256}$/

/** The token hash from an invitation link's query, or null when the link is not a usable invitation. */
export function invitationToken(
  tokenHash: string | undefined,
  type: string | undefined,
): string | null {
  return type === 'invite' && tokenHash !== undefined && TOKEN_HASH.test(tokenHash)
    ? tokenHash
    : null
}
