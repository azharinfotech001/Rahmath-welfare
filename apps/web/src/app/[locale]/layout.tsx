import { LOCALE_META } from '@rahmath/shared/i18n'
import { Notice } from '@rahmath/ui-web'
import type { Metadata, Viewport } from 'next'
import { NextIntlClientProvider } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { connection } from 'next/server'
import type { ReactNode } from 'react'
import { SiteFooter } from '../../components/SiteFooter.tsx'
import { SiteHeader } from '../../components/SiteHeader.tsx'
import { getEnvironment } from '../../env.ts'
import { resolveLocale } from '../../i18n/locale.ts'
import { MESSAGES } from '../../i18n/messages.ts'
import { FONT_VARIABLES } from '../fonts.ts'
import '../globals.css'

type Props = {
  children: ReactNode
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: Pick<Props, 'params'>): Promise<Metadata> {
  const locale = await resolveLocale(params)
  const t = await getTranslations({ locale, namespace: 'site' })
  return {
    metadataBase: new URL(getEnvironment().siteUrl),
    applicationName: t('name'),
    formatDetection: { telephone: false, email: false, address: false },
  }
}

export const viewport: Viewport = {
  themeColor: '#102a43',
  width: 'device-width',
  initialScale: 1,
}

export default async function LocaleLayout({ children, params }: Props) {
  // Every page is rendered per request so that it carries this request's CSP nonce.
  await connection()
  const locale = await resolveLocale(params)
  const meta = LOCALE_META[locale]
  const t = await getTranslations({ locale })
  // Client components (navigation, language links, the error boundary) need only these.
  const { nav, i18n, errors } = MESSAGES[locale]
  const clientMessages = { nav, i18n, errors }

  return (
    <html lang={meta.htmlLang} dir={meta.dir} className={FONT_VARIABLES}>
      <body className="flex min-h-dvh flex-col">
        <a href="#main" className="skip-link btn btn-primary">
          {t('nav.skipToContent')}
        </a>
        <NextIntlClientProvider locale={locale} messages={clientMessages}>
          <SiteHeader />
          <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
            {meta.translationStatus === 'draft' && (
              <div className="mx-auto w-full max-w-6xl px-4 pt-4">
                <Notice title={t('i18n.draftTranslationTitle')}>
                  {t('i18n.draftTranslationNotice')}
                </Notice>
              </div>
            )}
            {children}
          </main>
          <SiteFooter />
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
