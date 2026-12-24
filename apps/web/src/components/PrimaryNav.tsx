'use client'

import { useTranslations } from 'next-intl'
import { useId, useState } from 'react'
import { Link, usePathname } from '../i18n/navigation.ts'
import { PRIMARY_NAV, ROUTES } from '../site/routes.ts'

/**
 * Main navigation. Small screens get a Menu button; from the md breakpoint the list is
 * always shown. The footer repeats every link, so nothing depends on this script loading.
 */
export function PrimaryNav() {
  const t = useTranslations('nav')
  const pathname = usePathname()
  const listId = useId()
  // The menu is open only on the page where it was opened, so any navigation closes it.
  const [openedOn, setOpenedOn] = useState<string | null>(null)
  const isOpen = openedOn === pathname

  return (
    <nav aria-label={t('primaryLabel')} className="md:flex-1">
      <button
        type="button"
        className="btn btn-secondary md:hidden"
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={() => setOpenedOn(isOpen ? null : pathname)}
      >
        {t('menu')}
      </button>
      <ul
        id={listId}
        className={`${isOpen ? 'flex' : 'hidden'} mt-3 flex-col gap-1 md:mt-0 md:flex md:flex-row md:flex-wrap md:justify-end md:gap-x-4`}
      >
        {PRIMARY_NAV.map((key) => {
          const isCurrent = pathname === ROUTES[key]
          return (
            <li key={key}>
              <Link
                href={ROUTES[key]}
                aria-current={isCurrent ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center ${isCurrent ? 'font-bold' : ''}`}
                onClick={() => setOpenedOn(null)}
              >
                {t(key)}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
