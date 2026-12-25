'use server'

import { staffInviteSchema } from '@rahmath/shared/validation'
import { revalidatePath } from 'next/cache'
import { CONFIRM_PATH } from '../../../../auth/access.ts'
import { classifyDatabaseError } from '../../../../auth/errors.ts'
import { hasAnyRole, requireAal2 } from '../../../../auth/staff.ts'
import { getEnvironment } from '../../../../env.ts'
import { authErrorState } from '../../../../forms/server.ts'
import { failure, fromValidationError, readForm, type FormState } from '../../../../forms/state.ts'
import { logServerError } from '../../../../log.ts'
import { createServiceClient } from '../../../../supabase/service.ts'
import { sendStaffInvitation } from '../../../../staff/invitation.ts'

/**
 * Invites a staff member. The service-role client is used only after the caller is confirmed
 * as an active super admin at aal2, and only to create the account and send the invitation
 * (src/staff/invitation.ts, which refuses an email that already has an account). The staff profile is then
 * created with the caller's own session, so the database checks their authority again and the
 * audit log names them.
 */
export async function inviteStaff(_state: FormState, formData: FormData): Promise<FormState> {
  const { supabase, staff } = await requireAal2()
  if (!staff?.isActive || !hasAnyRole(staff, ['super_admin'])) {
    return failure('admin.invite.forbidden')
  }
  const parsed = staffInviteSchema.safeParse(
    readForm(formData, ['email', 'fullName', 'designation']),
  )
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  const { email, fullName, designation } = parsed.data

  const invitation = await sendStaffInvitation(
    createServiceClient().auth.admin,
    email,
    `${getEnvironment().siteUrl}${CONFIRM_PATH}`,
  )
  if (!invitation.ok) {
    if (invitation.stage === 'invite' && !invitation.rolledBack) {
      logServerError('remove account after failed invitation', invitation.error)
    }
    return authErrorState('invite staff', invitation.error)
  }

  const { error } = await supabase.rpc('create_staff_profile', {
    target_user: invitation.userId,
    staff_full_name: fullName,
    // The function stores an empty designation as null.
    staff_designation: designation ?? '',
  })
  if (error) {
    // The email has gone out; the custodian must finish the profile (docs/security/threat-model.md).
    logServerError(`create staff profile after invitation (user ${invitation.userId})`, error)
    const failed = classifyDatabaseError(error)
    return {
      status: 'error',
      messageKey: 'admin.invite.profileFailed',
      ...(failed.kind === 'refused' ? { detail: failed.detail } : {}),
    }
  }
  revalidatePath('/staff')
  return { status: 'success', messageKey: 'admin.invite.sent', messageValues: { email } }
}
