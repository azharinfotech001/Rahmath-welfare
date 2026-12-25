'use client'

import { useEffect, useRef } from 'react'

interface Props {
  readonly message: string
}

/**
 * The outcome of an action that moved the member to a new page or took away the control they
 * used (a removed document's button). A status region that arrives already filled may not be
 * announced, and focus would fall back to the page, so the message takes focus once, when it
 * first appears; screen readers then read it.
 */
export function Announcement({ message }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.focus()
  }, [])
  return (
    <div ref={ref} role="status" tabIndex={-1} className="feedback">
      {message}
    </div>
  )
}
