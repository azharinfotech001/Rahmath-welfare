import type { ReactNode } from 'react'

type Props = {
  title: string
  lead?: string
  children?: ReactNode
}

/** The page's single h1, on the navy band, with an optional lead paragraph. */
export function PageIntro({ title, lead, children }: Props) {
  return (
    <div className="surface-dark">
      <div className="mx-auto max-w-6xl px-4 py-10 md:py-14">
        <h1 className="section-heading measure">{title}</h1>
        {lead && <p className="measure mt-4 text-lead">{lead}</p>}
        {children}
      </div>
    </div>
  )
}
