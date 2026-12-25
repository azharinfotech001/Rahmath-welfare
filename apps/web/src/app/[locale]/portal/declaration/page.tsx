import { CONSENT_NOTICE_VERSION } from '@rahmath/shared/validation'
import { Notice } from '@rahmath/ui-web'
import { getTranslations } from 'next-intl/server'
import { PageIntro } from '../../../../components/PageIntro.tsx'
import { Section } from '../../../../components/Section.tsx'
import { Link } from '../../../../i18n/navigation.ts'
import { resolveLocale, type LocaleParams } from '../../../../i18n/locale.ts'
import { EDITABLE_STATUSES, loadApplication, requireMember } from '../../../../portal/data.ts'
import { PORTAL_ROUTES } from '../../../../portal/paths.ts'
import { DeclarationForm } from './DeclarationForm.tsx'

const POINTS = ['point1', 'point2', 'point3', 'point4', 'point5', 'point6'] as const

export default async function DeclarationPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
  const member = await requireMember(locale)
  const application = await loadApplication(member)
  const t = await getTranslations({ locale, namespace: 'portal' })
  const isEditable = application !== null && EDITABLE_STATUSES.has(application.status)

  return (
    <>
      <PageIntro title={t('declaration.title')} lead={t('declaration.lead')} />
      <div className="mx-auto max-w-6xl px-4 pt-10">
        <Notice title={t('declaration.draftTitle')}>
          <p>{t('declaration.draftBody')}</p>
        </Notice>
      </div>
      <Section id="declaration" title={t('declaration.heading')} tone="off-white">
        <ul className="list-disc space-y-2 ps-6">
          {POINTS.map((point) => (
            <li key={point}>{t(`declaration.${point}`)}</li>
          ))}
        </ul>
        {isEditable ? (
          <DeclarationForm
            locale={locale}
            consentVersion={CONSENT_NOTICE_VERSION}
            labels={{
              agree: t('declaration.agree'),
              submit: t('declaration.submit'),
              working: t('form.working'),
              fixDetails: t('declaration.fixDetails'),
            }}
          />
        ) : (
          <p>
            <Link href={PORTAL_ROUTES.home} className="btn btn-secondary">
              {t('nav.home')}
            </Link>
          </p>
        )}
      </Section>
    </>
  )
}
