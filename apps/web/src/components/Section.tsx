import { SectionHeading } from '@rahmath/ui-web'
import type { ReactNode } from 'react'

type Props = {
  id: string
  title: string
  tone?: 'white' | 'off-white'
  children: ReactNode
}

/** A page section labelled by its h2. */
export function Section({ id, title, tone = 'off-white', children }: Props) {
  const headingId = `${id}-heading`
  return (
    <section aria-labelledby={headingId} className={tone === 'white' ? 'bg-white' : 'bg-off-white'}>
      <div className="mx-auto max-w-6xl px-4 py-10">
        <SectionHeading level={2} id={headingId}>
          {title}
        </SectionHeading>
        <div className="measure mt-4 space-y-4">{children}</div>
      </div>
    </section>
  )
}
