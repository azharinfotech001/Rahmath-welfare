'use server'

import { newPasswordSchema } from '@rahmath/shared/validation'
import { redirect } from 'next/navigation'
import {
  MFA_PATH,
  needsAuthenticatorStep,
  pathWithNext,
  SET_PASSWORD_PATH,
} from '../../auth/access.ts'
import { verifiedAssuranceLevels } from '../../auth/assurance.ts'
import { authErrorState } from '../../forms/server.ts'
import { failure, fromValidationError, readForm, type FormState } from '../../forms/state.ts'
import { logServerError } from '../../log.ts'
import { createClient } from '../../supabase/server.ts'

/**
 * Sets the signed-in person's password: after accepting an invitation, or later at aal2. A
 * session that has not used the account's authenticator is sent to that step first.
 */
export async function setPassword(_state: FormState, formData: FormData): Promise<FormState> {
  const parsed = newPasswordSchema.safeParse(readForm(formData, ['password', 'confirmation']))
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  const supabase = await createClient()
  const assurance = await verifiedAssuranceLevels(supabase)
  if (!assurance.ok) {
    logServerError('set password assurance level', assurance.error)
    return failure('admin.errors.unexpected')
  }
  if (needsAuthenticatorStep(assurance.levels)) {
    redirect(pathWithNext(MFA_PATH, SET_PASSWORD_PATH))
  }
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  if (error) {
    return authErrorState('set password', error)
  }
  // At aal2 the proxy sends /mfa straight on to the dashboard.
  redirect(MFA_PATH)
}
