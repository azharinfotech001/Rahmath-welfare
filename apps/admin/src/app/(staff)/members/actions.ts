'use server'

import { memberStatusSchema } from '@rahmath/shared/validation'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAal2 } from '../../../auth/staff.ts'
import { databaseErrorState } from '../../../forms/server.ts'
import { fromValidationError, readForm, type FormState } from '../../../forms/state.ts'

/**
 * Suspends or reinstates a member, as the signed-in membership officer or society admin at
 * aal2. public.set_membership_status() checks the role again, refuses the caller's own
 * membership, records the event with the reason and notifies the member. The page then reloads
 * with the outcome, because the form it was sent from gives way to the opposite one.
 */
export async function setMemberStatus(_state: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAal2()
  const parsed = memberStatusSchema.safeParse(readForm(formData, ['memberId', 'status', 'reason']))
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  const { memberId, status, reason } = parsed.data
  const { error } = await supabase.rpc('set_membership_status', {
    member_id: memberId,
    new_status: status,
    reason,
  })
  if (error) {
    return databaseErrorState('set membership status', error)
  }
  revalidatePath('/members')
  revalidatePath(`/members/${memberId}`)
  redirect(`/members/${memberId}?outcome=${status === 'suspended' ? 'suspended' : 'reinstated'}`)
}
