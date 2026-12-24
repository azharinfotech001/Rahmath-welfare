import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { FactList } from '../../components/FactList.tsx'
import { Pending } from '../../components/Pending.tsx'
import { PrimaryActions } from '../../components/PrimaryActions.tsx'
import { Section } from '../../components/Section.tsx'
import { resolveLocale, type LocaleParams } from '../../i18n/locale.ts'
import { Link } from '../../i18n/navigation.ts'
import { pageMetadata } from '../../i18n/pageMetadata.ts'
import { ROUTES } from '../../site/routes.ts'

export function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  return pageMetadata(params, 'home')
}

const STEPS = ['Apply', 'Review', 'Decision', 'Disbursement', 'Repayment'] as const
const BENEFITS = ['Contributions', 'Qarz', 'Statements'] as const

export default async function HomePage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
  const t = await getTranslations({ locale })

  return (
    <>
      <div className="surface-dark">
        <div className="mx-auto max-w-6xl px-4 py-12 md:py-20">
          <p className="font-semibold text-gold">{t('site.tagline')}</p>
          <h1 className="section-heading measure mt-4">{t('pages.home.title')}</h1>
          <p className="measure mt-4 text-lead">{t('pages.home.heroLead')}</p>
          <PrimaryActions />
        </div>
      </div>

      <Section id="about" title={t('pages.home.aboutTitle')} tone="white">
        <p>{t('pages.home.aboutBody')}</p>
        <p>
          <Link href={ROUTES.about}>{t('nav.about')}</Link>
        </p>
      </Section>

      <Section id="qarz" title={t('pages.home.qarzTitle')}>
        <p>{t('pages.home.qarzBody')}</p>
        <ul className="list-disc space-y-1 ps-6">
          <li>{t('pages.bilaSudiQarz.termsNoInterest')}</li>
          <li>{t('pages.bilaSudiQarz.termsPeople')}</li>
        </ul>
        <p>
          <Link href={ROUTES.bilaSudiQarz}>{t('nav.bilaSudiQarz')}</Link>
        </p>
      </Section>

      <Section id="how" title={t('pages.home.howTitle')} tone="white">
        <ol className="space-y-4">
          {STEPS.map((step, index) => (
            <li key={step} className="flex gap-4">
              <span aria-hidden="true" className="font-heading text-2xl font-bold text-emerald">
                {index + 1}
              </span>
              <div>
                <h3>{t(`pages.home.how${step}Title`)}</h3>
                <p className="mt-1">{t(`pages.home.how${step}Body`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="benefits" title={t('pages.home.benefitsTitle')}>
        <ul className="space-y-4">
          {BENEFITS.map((benefit) => (
            <li key={benefit}>
              <h3>{t(`pages.home.benefit${benefit}Title`)}</h3>
              <p className="mt-1">{t(`pages.home.benefit${benefit}Body`)}</p>
            </li>
          ))}
        </ul>
        <p>
          <Link href={ROUTES.membership}>{t('nav.membership')}</Link>
        </p>
      </Section>

      <Section id="welfare" title={t('pages.home.welfareTitle')} tone="white">
        <p>{t('pages.home.welfareBody')}</p>
        <Pending fact="welfarePrograms" field={t('pages.home.welfareTitle')} />
      </Section>

      <Section id="impact" title={t('pages.home.impactTitle')}>
        <p>{t('pages.home.impactBody')}</p>
        <Pending fact="impactFigures" field={t('pages.home.impactTitle')} />
      </Section>

      <Section id="announcements" title={t('pages.home.announcementsTitle')} tone="white">
        <p>{t('pages.announcements.empty')}</p>
      </Section>

      <Section id="testimonials" title={t('pages.home.testimonialsTitle')}>
        <p>{t('pages.home.testimonialsBody')}</p>
        <Pending fact="testimonials" field={t('pages.home.testimonialsTitle')} />
      </Section>

      <Section id="contact" title={t('pages.home.contactTitle')} tone="white">
        <FactList names={['officeAddress', 'officeHours', 'phone', 'whatsapp', 'email']} />
      </Section>
    </>
  )
}
