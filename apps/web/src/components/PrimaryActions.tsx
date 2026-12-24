import { getTranslations } from 'next-intl/server'
import { Link } from '../i18n/navigation.ts'
import { ROUTES } from '../site/routes.ts'

/** The four calls to action the spec asks for on the home page. */
export async function PrimaryActions() {
  const t = await getTranslations('cta')
  return (
    <ul className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <li>
        <Link href={ROUTES.register} className="btn btn-primary w-full sm:w-auto">
          {t('becomeMember')}
        </Link>
      </li>
      <li>
        <Link href={ROUTES.bilaSudiQarz} className="btn btn-primary w-full sm:w-auto">
          {t('applyQarz')}
        </Link>
      </li>
      <li>
        <Link href={ROUTES.login} className="btn btn-secondary w-full sm:w-auto">
          {t('memberLogin')}
        </Link>
      </li>
      <li>
        <Link href={ROUTES.mission} className="btn btn-secondary w-full sm:w-auto">
          {t('learnMission')}
        </Link>
      </li>
    </ul>
  )
}
