import { ToBeConfirmed } from '@rahmath/ui-web'
import { getTranslations } from 'next-intl/server'
import { organization, type FactName } from '../content/organization.ts'

type Props = {
  /** The organization fact this block shows once the society confirms it. */
  fact: FactName
  /** Names the missing content for screen readers, for example "Mission statement". */
  field: string
}

/** A block of society-supplied content: its confirmed text, or a "To be confirmed" marker. */
export async function Pending({ fact, field }: Props) {
  const entry = organization[fact]
  if (entry.verified) {
    return <p>{entry.value}</p>
  }
  const t = await getTranslations('placeholder')
  return (
    <p>
      <ToBeConfirmed label={t('toBeConfirmed')} field={field} />
    </p>
  )
}
