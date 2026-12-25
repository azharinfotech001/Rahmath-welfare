'use server'

import {
  roleChangeSchema,
  staffStatusSchema,
  superAdminChangeSchema,
} from '@rahmath/shared/validation'
import { revalidatePath } from 'next/cache'
import { requireAal2 } from '../../../auth/staff.ts'
import { databaseErrorState } from '../../../forms/server.ts'
import { fromValidationError, readForm, success, type FormState } from '../../../forms/state.ts'

/**
 * Changes to staff. Each runs as the signed-in staff member at aal2; the database function
 * checks their authority again, refuses changes to themselves, and writes the audit log with
 * the reason given here.
 */

function refresh(userId: string): void {
  revalidatePath('/staff')
  revalidatePath(`/staff/${userId}`)
}

export async function grantRole(_state: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAal2()
  const parsed = roleChangeSchema.safeParse(readForm(formData, ['userId', 'role', 'reason']))
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  const { userId, role, reason } = parsed.data
  const { error } = await supabase.rpc('grant_role', {
    target_user: userId,
    granted_role: role,
    grant_reason: reason,
  })
  if (error) {
    return databaseErrorState('grant role', error)
  }
  refresh(userId)
  return success('admin.staff.roleGranted')
}

export async function revokeRole(_state: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAal2()
  const parsed = roleChangeSchema.safeParse(readForm(formData, ['userId', 'role', 'reason']))
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  const { userId, role, reason } = parsed.data
  const { error } = await supabase.rpc('revoke_role', {
    target_user: userId,
    revoked_role: role,
    revocation_reason: reason,
  })
  if (error) {
    return databaseErrorState('revoke role', error)
  }
  refresh(userId)
  return success('admin.staff.roleRevoked')
}

export async function setStaffStatus(_state: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAal2()
  const parsed = staffStatusSchema.safeParse(readForm(formData, ['userId', 'makeActive', 'reason']))
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  const { userId, makeActive, reason } = parsed.data
  const { error } = await supabase.rpc('set_staff_active', {
    target_user: userId,
    make_active: makeActive,
    change_reason: reason,
  })
  if (error) {
    return databaseErrorState('set staff status', error)
  }
  refresh(userId)
  return success('admin.staff.statusChanged')
}

/** Only a proposal: a different super admin approves it on the super admin requests page. */
export async function requestSuperAdminChange(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const { supabase } = await requireAal2()
  const parsed = superAdminChangeSchema.safeParse(
    readForm(formData, ['userId', 'change', 'reason']),
  )
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  const { userId, change, reason } = parsed.data
  const { error } = await supabase.rpc('request_super_admin_change', {
    target_user: userId,
    proposed_change: change,
    change_reason: reason,
  })
  if (error) {
    return databaseErrorState('request super admin change', error)
  }
  refresh(userId)
  revalidatePath('/super-admin-requests')
  return success('admin.staff.requestCreated')
}
