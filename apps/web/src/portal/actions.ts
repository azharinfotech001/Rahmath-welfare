'use server'

import { redirect } from 'next/navigation'
import { ROUTES } from '../site/routes.ts'
import { formLocale } from './forms.ts'
import { logServerError } from './log.ts'
import { createClient } from './supabase.ts'

/** Ends the session in this browser (scope "local"); other devices stay signed in. */
export async function signOut(formData: FormData): Promise<void> {
  const locale = formLocale(formData)
  const supabase = await createClient()
  const { error } = await supabase.auth.signOut({ scope: 'local' })
  if (error) {
    // The cookies are cleared by the client even when the server call fails.
    logServerError('portal sign-out', error)
  }
  redirect(`/${locale}${ROUTES.login}`)
}
