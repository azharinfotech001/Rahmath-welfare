'use server'

import { redirect } from 'next/navigation'
import { SIGN_IN_PATH } from '../../auth/access.ts'
import { logServerError } from '../../log.ts'
import { createClient } from '../../supabase/server.ts'

/**
 * Ends this browser's session. The session cookies are cleared even if the auth server cannot
 * be reached, so the person is signed out here either way; the failure is logged.
 */
export async function signOut(): Promise<void> {
  const supabase = await createClient()
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  if (error) {
    logServerError('sign-out', error)
  }
  redirect(SIGN_IN_PATH)
}
