import { getTranslations } from 'next-intl/server'
import { signOut } from '../app/actions/sign-out.ts'

/** A plain form posting to the sign-out action, so it works before any script has loaded. */
export async function SignOutButton() {
  const t = await getTranslations('admin.shell')
  return (
    <form action={signOut}>
      <button type="submit" className="btn btn-secondary">
        {t('signOut')}
      </button>
    </form>
  )
}
