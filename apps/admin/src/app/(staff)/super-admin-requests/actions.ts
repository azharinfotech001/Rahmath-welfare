'use server'

import { STAFF_MESSAGE_KEYS, superAdminDecisionSchema } from '@rahmath/shared/validation'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { requireAal2 } from '../../../auth/staff.ts'
import { databaseErrorState } from '../../../forms/server.ts'
import { fromValidationError, readForm, type FormState } from '../../../forms/state.ts'

const decisionSchema = superAdminDecisionSchema.extend({
  decision: z.enum(['approve', 'reject'], { error: STAFF_MESSAGE_KEYS.invalidRequest }),
})

/**
 * Approves or rejects a proposed super admin change. The database refuses the person who
 * proposed it, the person it is about, and anyone who is not a super admin at aal2. On success
 * the page reloads with the outcome, because the request leaves the list it was decided from.
 */
export async function decideRequest(_state: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAal2()
  const parsed = decisionSchema.safeParse(readForm(formData, ['requestId', 'reason', 'decision']))
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  const { requestId, reason, decision } = parsed.data
  const { error } =
    decision === 'approve'
      ? await supabase.rpc('approve_super_admin_change', {
          request_id: requestId,
          approval_reason: reason,
        })
      : await supabase.rpc('reject_super_admin_change', {
          request_id: requestId,
          rejection_reason: reason,
        })
  if (error) {
    return databaseErrorState(`${decision} super admin change`, error)
  }
  revalidatePath('/super-admin-requests')
  revalidatePath('/staff', 'layout')
  redirect(`/super-admin-requests?outcome=${decision === 'approve' ? 'approved' : 'rejected'}`)
}
