'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

export type NavItem = {
  readonly href: string
  readonly label: string
}

type Props = {
  readonly label: string
  readonly items: readonly NavItem[]
}

const isCurrent = (pathname: string, href: string): boolean =>
  href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`)

/** The section links; the current section is marked for screen readers and with a gold rule. */
export function StaffNav({ label, items }: Props) {
  const pathname = usePathname()
  return (
    <nav aria-label={label} className="admin-nav">
      <ul>
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={isCurrent(pathname, item.href) ? 'page' : undefined}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
