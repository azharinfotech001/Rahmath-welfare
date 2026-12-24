import { ToBeConfirmed } from '@rahmath/ui-web'
import { getTranslations } from 'next-intl/server'
import { organization } from '../content/organization.ts'

/** Facts that have a label in the fields namespace. */
type LabelledFact =
  | 'registeredName'
  | 'registrationNumber'
  | 'registrationDate'
  | 'registrationAct'
  | 'officeAddress'
  | 'officeHours'
  | 'phone'
  | 'whatsapp'
  | 'email'
  | 'committee'
  | 'bankDetails'
  | 'taxExemption'

/** Numbers and addresses that must not be reordered inside Urdu text. */
const LEFT_TO_RIGHT: ReadonlySet<LabelledFact> = new Set([
  'phone',
  'whatsapp',
  'email',
  'registrationNumber',
])

type Props = {
  names: readonly LabelledFact[]
}

/** Organization facts: the confirmed value, or a visible "To be confirmed" marker. */
export async function FactList({ names }: Props) {
  const t = await getTranslations()
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[minmax(10rem,auto)_1fr]">
      {names.map((name) => {
        const fact = organization[name]
        return (
          <div key={name} className="contents">
            <dt className="font-semibold">{t(`fields.${name}`)}</dt>
            <dd>
              {fact.verified ? (
                <bdi dir={LEFT_TO_RIGHT.has(name) ? 'ltr' : undefined}>{fact.value}</bdi>
              ) : (
                <ToBeConfirmed label={t('placeholder.toBeConfirmed')} />
              )}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
