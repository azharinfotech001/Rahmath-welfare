import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import {
  MFA_PATH,
  needsAuthenticatorStep,
  pathWithNext,
  SET_PASSWORD_PATH,
} from '../../auth/access.ts'
import { verifiedAssuranceLevels } from '../../auth/assurance.ts'
import { AuthShell } from '../../components/AuthShell.tsx'
import { createClient } from '../../supabase/server.ts'
import { SetPasswordForm } from './SetPasswordForm.tsx'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.setPassword')
  return { title: t('title') }
}

export default async function SetPasswordPage() {
  const supabase = await createClient()
  const [t, assurance] = await Promise.all([
    getTranslations('admin.setPassword'),
    verifiedAssuranceLevels(supabase),
  ])
  if (!assurance.ok) {
    throw new Error('Could not read the session assurance level', { cause: assurance.error })
  }
  if (needsAuthenticatorStep(assurance.levels)) {
    redirect(pathWithNext(MFA_PATH, SET_PASSWORD_PATH))
  }
  return (
    <AuthShell title={t('title')} intro={t('intro')}>
      <SetPasswordForm />
    </AuthShell>
  )
}
