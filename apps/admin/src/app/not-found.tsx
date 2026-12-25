import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import Link from 'next/link'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.notFound')
  return { title: t('title') }
}

export default async function NotFound() {
  const t = await getTranslations('admin.notFound')
  return (
    <main id="main" tabIndex={-1} className="admin-main stack">
      <h1>{t('title')}</h1>
      <p>{t('body')}</p>
      <p>
        <Link href="/">{t('home')}</Link>
      </p>
    </main>
  )
}
