import { useId, type ReactNode } from 'react'

type Props = {
  title: string
  children: ReactNode
}

/** A labelled note, for example "Draft translation" or "Registration is not open yet". */
export function Notice({ title, children }: Props) {
  const titleId = useId()
  return (
    <aside role="note" aria-labelledby={titleId} className="notice">
      <p id={titleId} className="notice-title">
        {title}
      </p>
      <div>{children}</div>
    </aside>
  )
}
