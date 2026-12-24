import { getTranslations } from 'next-intl/server'
import { Link } from '../i18n/navigation.ts'
import { documentTitle } from '../site/metadata.ts'
import { PageIntro } from './PageIntro.tsx'

/** The localized "page not found" content, used for unknown paths and for notFound(). */
export async function NotFoundView() {
  const t = await getTranslations()
  return (
    <>
      {/* Next.js applies no route metadata to a 404, so the title is set here; React hoists it. */}
      <title>{documentTitle('notFound', t('errors.notFoundTitle'), t('site.name'))}</title>
      <PageIntro title={t('errors.notFoundTitle')} lead={t('errors.notFoundBody')} />
      <div className="mx-auto max-w-6xl px-4 py-10">
        <Link href="/" className="btn btn-primary">
          {t('errors.backHome')}
        </Link>
      </div>
    </>
  )
}
