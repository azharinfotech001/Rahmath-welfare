import type { ReactNode } from 'react'

type Props = {
  level: 2 | 3
  /** Anchor for in-page links and for aria-labelledby on the surrounding section. */
  id?: string
  children: ReactNode
}

/** A section heading with the gold ledger rule above it. Pages own their single h1. */
export function SectionHeading({ level, id, children }: Props) {
  const Heading = level === 2 ? 'h2' : 'h3'
  return (
    <Heading id={id} className="section-heading">
      {children}
    </Heading>
  )
}
