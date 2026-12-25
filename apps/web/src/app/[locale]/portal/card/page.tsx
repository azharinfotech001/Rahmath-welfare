import { Notice } from '@rahmath/ui-web'
import { getTranslations } from 'next-intl/server'
import { PageIntro } from '../../../../components/PageIntro.tsx'
import { resolveLocale, type LocaleParams } from '../../../../i18n/locale.ts'
import { loadMembership, requireMember } from '../../../../portal/data.ts'
import { portalPath } from '../../../../portal/paths.ts'
import { CardDownloads } from './CardDownloads.tsx'

/** Card width and height (85.6 mm × 54 mm at 10 units per mm), so the page does not jump. */
const CARD_WIDTH = 856
const CARD_HEIGHT = 540

export default async function CardPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params)
  const member = await requireMember(locale)
  const membership = await loadMembership(member)
  const t = await getTranslations({ locale, namespace: 'portal.card' })
  const imageUrl = portalPath(locale, 'cardImage')

  return (
    <>
      <PageIntro title={t('title')} lead={t('lead')} />
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10">
        {membership?.status === 'active' ? (
          <>
            {/* The card is a private, per-member SVG; Next's image optimiser is off (next.config.ts). */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              width={CARD_WIDTH}
              height={CARD_HEIGHT}
              alt={t('imageAlt', { name: membership.fullName, memberNo: membership.memberNo })}
              className="h-auto w-full max-w-2xl rounded-card border border-line"
            />
            <CardDownloads
              imageUrl={imageUrl}
              fileName={`membership-card-${membership.memberNo}`}
              labels={{
                downloadSvg: t('downloadSvg'),
                downloadPng: t('downloadPng'),
                pngFailed: t('pngFailed'),
              }}
            />
          </>
        ) : (
          <Notice title={t('title')}>
            <p>{membership ? t('notActive') : t('notMember')}</p>
          </Notice>
        )}
      </div>
    </>
  )
}
