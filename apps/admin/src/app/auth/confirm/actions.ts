'use server'

import { STAFF_MESSAGE_KEYS } from '@rahmath/shared/validation'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { SET_PASSWORD_PATH } from '../../../auth/access.ts'
import { authErrorState } from '../../../forms/server.ts'
import { fromValidationError, readForm, type FormState } from '../../../forms/state.ts'
import { createClient } from '../../../supabase/server.ts'
import { TOKEN_HASH } from './token.ts'

const confirmSchema = z.object({
  tokenHash: z.string({ error: STAFF_MESSAGE_KEYS.invalidRequest }).regex(TOKEN_HASH, {
    error: STAFF_MESSAGE_KEYS.invalidRequest,
  }),
})

/**
 * Uses the invitation token. This runs only when the person presses the button, never when
 * the link is opened, so email link scanners cannot use the token up. Success gives a
 * password-only session for choosing a password.
 */
export async function acceptInvitation(_state: FormState, formData: FormData): Promise<FormState> {
  const parsed = confirmSchema.safeParse(readForm(formData, ['tokenHash']))
  if (!parsed.success) {
    return fromValidationError(parsed.error)
  }
  const supabase = await createClient()
  const { error } = await supabase.auth.verifyOtp({
    type: 'invite',
    token_hash: parsed.data.tokenHash,
  })
  if (error) {
    return authErrorState('accept invitation', error)
  }
  redirect(SET_PASSWORD_PATH)
}
