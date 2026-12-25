import { TELANGANA_DISTRICTS } from '@rahmath/shared/validation'
import { Notice } from '@rahmath/ui-web'
import { getTranslations } from 'next-intl/server'
import { PageIntro } from '../../../../components/PageIntro.tsx'
import { Link } from '../../../../i18n/navigation.ts'
import { resolveLocale, type LocaleParams } from '../../../../i18n/locale.ts'
import {
  EDITABLE_STATUSES,
  loadApplication,
  loadMembership,
  requireMember,
} from '../../../../portal/data.ts'
import { PORTAL_ROUTES } from '../../../../portal/paths.ts'
import { DetailsForm } from './DetailsForm.tsx'

export default async function ApplicationPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
  const member = await requireMember(locale)
  const [application, membership] = await Promise.all([
    loadApplication(member),
    loadMembership(member),
  ])
  const t = await getTranslations({ locale, namespace: 'portal' })
  const draft = application && EDITABLE_STATUSES.has(application.status) ? application : null
  // Members cannot apply again; a rejected or withdrawn applicant may start a new application.
  const isClosed = application?.status === 'rejected' || application?.status === 'withdrawn'
  const isEditable = membership === null && (!application || draft !== null || isClosed)

  return (
    <>
      <PageIntro title={t('application.title')} lead={t('application.lead')} />
      <div className="mx-auto max-w-6xl px-4 py-10">
        {isEditable ? (
          <DetailsForm
            locale={locale}
            initial={{
              fullName: draft?.full_name,
              dateOfBirth: draft?.date_of_birth ?? undefined,
              addressLine: draft?.address_line ?? undefined,
              district: draft?.district ?? undefined,
              pinCode: draft?.pin_code ?? undefined,
              occupation: draft?.occupation ?? undefined,
              email: draft?.email ?? undefined,
            }}
            districts={TELANGANA_DISTRICTS.map((district) => [
              district,
              t(`districts.${district}`),
            ])}
            labels={{
              fields: {
                fullName: t('application.fullName'),
                dateOfBirth: t('application.dateOfBirth'),
                addressLine: t('application.addressLine'),
                district: t('application.district'),
                pinCode: t('application.pinCode'),
                occupation: t('application.occupation'),
                email: t('application.email'),
              },
              chooseDistrict: t('application.chooseDistrict'),
              optional: t('form.optional'),
              recheckNote: t('application.recheckNote'),
              save: t('application.save'),
              working: t('form.working'),
            }}
          />
        ) : (
          <div className="grid gap-4">
            <Notice title={t('home.statusLabel')}>
              <p>{membership ? t('errors.alreadyMember') : t('errors.applicationLocked')}</p>
            </Notice>
            <p>
              <Link href={PORTAL_ROUTES.home} className="btn btn-secondary">
                {t('nav.home')}
              </Link>
            </p>
          </div>
        )}
      </div>
    </>
  )
}
