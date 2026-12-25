import { AuthError, type SupabaseClient } from '@supabase/supabase-js'

type Admin = SupabaseClient['auth']['admin']

/** The admin calls an invitation needs, so tests can supply them. */
export type InvitationAdmin = {
  readonly createUser: Admin['createUser']
  readonly inviteUserByEmail: Admin['inviteUserByEmail']
  readonly deleteUser: Admin['deleteUser']
}

export type InvitationResult =
  | { readonly ok: true; readonly userId: string }
  | { readonly ok: false; readonly stage: 'create'; readonly error: AuthError }
  | {
      readonly ok: false
      readonly stage: 'invite'
      readonly error: AuthError
      /** False when the account created for the invitation is still there. */
      readonly rolledBack: boolean
    }

/**
 * Creates the auth account first, then sends the invitation to it. Inviting directly would
 * reuse an unconfirmed account that someone else signed up with, password included, so after
 * the invitee accepted, that person could sign in too. Creating first refuses any email that
 * already has an account. If the email cannot be sent, the account just created is removed.
 */
export async function sendStaffInvitation(
  admin: InvitationAdmin,
  email: string,
  redirectTo: string,
): Promise<InvitationResult> {
  const created = await admin.createUser({ email, email_confirm: false })
  if (created.error || !created.data.user) {
    return {
      ok: false,
      stage: 'create',
      error: created.error ?? new AuthError('No user was created'),
    }
  }
  const userId = created.data.user.id
  const invited = await admin.inviteUserByEmail(email, { redirectTo })
  if (!invited.error && invited.data.user?.id === userId) {
    return { ok: true, userId }
  }
  const error = invited.error ?? new AuthError('The invitation went to a different account')
  const removed = await admin.deleteUser(userId)
  return { ok: false, stage: 'invite', error, rolledBack: !removed.error }
}
