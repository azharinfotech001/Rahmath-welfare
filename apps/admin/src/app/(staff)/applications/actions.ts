'use server'

import {
  applicationDecisionSchema,
  applicationIdSchema,
  documentReviewSchema,
} from '@rahmath/shared/validation'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requireAal2 } from '../../../auth/staff.ts'
import { databaseErrorState } from '../../../forms/server.ts'
import { fromValidationError, readForm, success, type FormState } from '../../../forms/state.ts'
import type { ApplicationOutcome } from '../../../membership/rules.ts'

/**
 * A membership officer's decisions on an application. Each runs as the signed-in officer at
 * aal2; the database function checks the role again, refuses an officer's own application,
 * locks the application and records the event (and notifies the applicant where it says so).
 * A decision that moves the application on takes its own form off the page, so it reloads the
 * page with the outcome instead of answering in the form.
 */

function refresh(applicationId: string): void {
  revalidatePath('/applications')
  revalidatePath(`/applications/${applicationId}`)
}

function showOutcome(applicationId: string, outcome: ApplicationOutcome): never {
  refresh(applicationId)
  redirect(`/applications/${applicationId}?outcome=${outcome}`)
}

export async function startReview(_state: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAal2()
  const parsed = applicationIdSchema.safeParse(readForm(formData, ['applicationId']))
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  const { applicationId } = parsed.data
  const { error } = await supabase.rpc('start_membership_review', {
    application_id: applicationId,
  })
  if (error) {
    return databaseErrorState('start membership review', error)
  }
  showOutcome(applicationId, 'reviewStarted')
}

export async function requestInformation(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const { supabase } = await requireAal2()
  const parsed = applicationDecisionSchema.safeParse(
    readForm(formData, ['applicationId', 'reason']),
  )
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  const { applicationId, reason } = parsed.data
  const { error } = await supabase.rpc('request_membership_information', {
    application_id: applicationId,
    reason,
  })
  if (error) {
    return databaseErrorState('request membership information', error)
  }
  showOutcome(applicationId, 'infoRequested')
}

export async function reviewDocument(_state: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAal2()
  const parsed = documentReviewSchema.safeParse(
    readForm(formData, ['documentId', 'decision', 'note']),
  )
  const applicationId = applicationIdSchema.safeParse(readForm(formData, ['applicationId']))
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  if (!applicationId.success) {
    return fromValidationError(applicationId.error)
  }
  const { documentId, decision, note } = parsed.data
  const { error } = await supabase.rpc('review_member_document', {
    document_id: documentId,
    decision,
    // The function keeps a note only on a rejection.
    note: note ?? '',
  })
  if (error) {
    return databaseErrorState('review member document', error)
  }
  refresh(applicationId.data.applicationId)
  return success(
    decision === 'verified'
      ? 'admin.membership.documentVerified'
      : 'admin.membership.documentRejected',
  )
}

export async function approveApplication(
  _state: FormState,
  formData: FormData,
): Promise<FormState> {
  const { supabase } = await requireAal2()
  const parsed = applicationIdSchema.safeParse(readForm(formData, ['applicationId']))
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  const { applicationId } = parsed.data
  const { error } = await supabase.rpc('approve_membership_application', {
    application_id: applicationId,
  })
  if (error) {
    return databaseErrorState('approve membership application', error)
  }
  revalidatePath('/members')
  showOutcome(applicationId, 'approved')
}

export async function rejectApplication(_state: FormState, formData: FormData): Promise<FormState> {
  const { supabase } = await requireAal2()
  const parsed = applicationDecisionSchema.safeParse(
    readForm(formData, ['applicationId', 'reason']),
  )
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  const { applicationId, reason } = parsed.data
  const { error } = await supabase.rpc('reject_membership_application', {
    application_id: applicationId,
    reason,
  })
  if (error) {
    return databaseErrorState('reject membership application', error)
  }
  showOutcome(applicationId, 'rejected')
}
