type Props = {
  /** The translated "To be confirmed" text. */
  label: string
  /** Names the missing fact for screen readers when nearby text does not already say it. */
  field?: string
  surface?: 'light' | 'dark'
}

/**
 * Marks an organisation fact the society has not yet confirmed. Spec rule: unverified details
 * are shown as editable placeholders, never invented.
 */
export function ToBeConfirmed({ label, field, surface = 'light' }: Props) {
  const className = surface === 'dark' ? 'tbc tbc-dark' : 'tbc'
  return (
    <span className={className} data-placeholder="true">
      {field && <span className="sr-only">{`${field}: `}</span>}
      {label}
    </span>
  )
}
