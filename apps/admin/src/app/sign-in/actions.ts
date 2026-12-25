'use server'

import { signInSchema } from '@rahmath/shared/validation'
import { redirect } from 'next/navigation'
import { MFA_PATH, pathWithNext } from '../../auth/access.ts'
import { authErrorState } from '../../forms/server.ts'
import { fromValidationError, readForm, type FormState } from '../../forms/state.ts'
import { createClient } from '../../supabase/server.ts'

/**
 * Step one of two: email and password. Success gives a password-only (aal1) session, which
 * opens nothing but the authenticator step. A wrong password and an unknown email give the
 * same message. Supabase Auth applies its own attempt limits.
 */
export async function signIn(_state: FormState, formData: FormData): Promise<FormState> {
  const fields = readForm(formData, ['email', 'password', 'next'])
  const parsed = signInSchema.safeParse(fields)
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)
  if (error) {
    return authErrorState('sign-in', error)
  }
  redirect(pathWithNext(MFA_PATH, fields.next))
}
