import { getTranslations } from 'next-intl/server'
import { Link } from '../i18n/navigation.ts'
import { FOOTER_LEGAL_NAV, PRIMARY_NAV, ROUTES } from '../site/routes.ts'

const FOOTER_NAV = ['home', ...PRIMARY_NAV, 'register', 'login'] as const

const currentYearInIndia = (): number =>
  Number(
    new Intl.DateTimeFormat('en-IN', { year: 'numeric', timeZone: 'Asia/Kolkata' }).format(
      new Date(),
    ),
  )

export async function SiteFooter() {
  const t = await getTranslations()
  return (
    <footer className="surface-dark">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-3">
        <div>
          <p className="font-heading text-lg font-bold">{t('site.name')}</p>
          <p className="mt-2 text-gold">{t('site.tagline')}</p>
          <p className="mt-2">{t('site.location')}</p>
        </div>
        <nav aria-label={t('nav.footerLabel')}>
          <ul className="grid grid-cols-2 gap-x-4">
            {FOOTER_NAV.map((key) => (
              <li key={key}>
                <Link href={ROUTES[key]} className="inline-flex min-h-11 items-center">
                  {t(`nav.${key}`)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <nav aria-label={t('nav.legalLabel')}>
            <ul>
              {FOOTER_LEGAL_NAV.map((key) => (
                <li key={key}>
                  <Link href={ROUTES[key]} className="inline-flex min-h-11 items-center">
                    {t(`nav.${key}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <p className="mt-4 text-small">{t('footer.rights', { year: currentYearInIndia() })}</p>
        </div>
      </div>
    </footer>
  )
}
