import { LOCALE_META } from '@rahmath/shared/i18n'
import { Notice } from '@rahmath/ui-web'
import type { Metadata, Viewport } from 'next'
import { NextIntlClientProvider } from 'next-intl'
import { getTranslations } from 'next-intl/server'
import { cookies } from 'next/headers'
import { connection } from 'next/server'
import type { ReactNode } from 'react'
import { LOCALE_COOKIE, resolveLocale } from '../i18n/locale.ts'
import { MESSAGES } from '../i18n/messages.ts'
import { FONT_VARIABLES } from './fonts.ts'
import './globals.css'

type Props = {
  readonly children: ReactNode
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.meta')
  return {
    title: { default: t('title'), template: `%s | ${t('title')}` },
    description: t('description'),
    // Never indexed: the X-Robots-Tag header (next.config.ts) says the same for every response.
    robots: { index: false, follow: false, nocache: true },
    formatDetection: { telephone: false, email: false, address: false },
  }
}

export const viewport: Viewport = {
  themeColor: '#102a43',
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout({ children }: Props) {
  // Every page is rendered per request: it carries this request's CSP nonce and session.
  await connection()
  const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value)
  const meta = LOCALE_META[locale]
  const t = await getTranslations()
  // Client components need only the admin texts and the validation messages.
  const { admin, validation } = MESSAGES[locale]

  return (
    <html lang={meta.htmlLang} dir={meta.dir} className={FONT_VARIABLES}>
      <body className="min-h-dvh">
        <a href="#main" className="skip-link btn btn-primary">
          {t('admin.shell.skipToContent')}
        </a>
        <NextIntlClientProvider locale={locale} messages={{ admin, validation }}>
          {meta.translationStatus === 'draft' && (
            <div className="draft-notice">
              <Notice title={t('i18n.draftTranslationTitle')}>
                {t('i18n.draftTranslationNotice')}
              </Notice>
            </div>
          )}
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
