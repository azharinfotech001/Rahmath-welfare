'use client'

import { Link, usePathname } from '../../i18n/navigation.ts'
import { PORTAL_ROUTES, type PortalRouteKey } from '../paths.ts'

interface Props {
  readonly label: string
  readonly links: Readonly<Record<Exclude<PortalRouteKey, 'cardImage'>, string>>
}

const ORDER = ['home', 'application', 'documents', 'declaration', 'card'] as const

/** The portal's own navigation; the current page is marked for screen readers too. */
export function PortalNav({ label, links }: Props) {
  const pathname = usePathname()
  return (
    <nav aria-label={label}>
      <ul className="flex flex-wrap gap-x-4 gap-y-2">
        {ORDER.map((key) => {
          const href = PORTAL_ROUTES[key]
          const isCurrent = pathname === href
          return (
            <li key={key}>
              <Link
                href={href}
                aria-current={isCurrent ? 'page' : undefined}
                // 44 px tall, like the site's other tap targets.
                className={`inline-block py-2.5 ${isCurrent ? 'font-bold text-navy' : 'text-emerald'}`}
              >
                {links[key]}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
