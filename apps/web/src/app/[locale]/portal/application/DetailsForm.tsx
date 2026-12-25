'use client'

import { useActionState, useId } from 'react'
import { FormFeedback } from '../../../../portal/components/FormFeedback.tsx'
import { SubmitButton } from '../../../../portal/components/SubmitButton.tsx'
import { TextField } from '../../../../portal/components/TextField.tsx'
import { IDLE } from '../../../../portal/forms.ts'
import { saveDetails } from './actions.ts'

export type DetailField =
  'fullName' | 'dateOfBirth' | 'addressLine' | 'district' | 'pinCode' | 'occupation' | 'email'

export interface DetailsLabels {
  readonly fields: Readonly<Record<DetailField, string>>
  readonly chooseDistrict: string
  readonly optional: string
  readonly recheckNote: string
  readonly save: string
  readonly working: string
}

interface Props {
  readonly locale: string
  readonly labels: DetailsLabels
  readonly initial: Readonly<Partial<Record<DetailField, string>>>
  /** [stored value, name in the reader's language], in the database's order. */
  readonly districts: ReadonlyArray<readonly [string, string]>
}

export function DetailsForm({ locale, labels, initial, districts }: Props) {
  const [state, action] = useActionState(saveDetails, IDLE)
  const value = (name: DetailField) => state.values?.[name] ?? initial[name]
  const error = (name: DetailField) => state.fieldErrors?.[name]
  const addressId = useId()
  const districtId = useId()
  return (
    <form action={action} className="grid max-w-xl gap-5" noValidate>
      <input type="hidden" name="locale" value={locale} />
      <FormFeedback state={state} />
      <TextField
        label={labels.fields.fullName}
        name="fullName"
        autoComplete="name"
        maxLength={120}
        required
        defaultValue={value('fullName')}
        error={error('fullName')}
      />
      <TextField
        label={labels.fields.dateOfBirth}
        name="dateOfBirth"
        type="date"
        autoComplete="bday"
        dir="ltr"
        required
        defaultValue={value('dateOfBirth')}
        error={error('dateOfBirth')}
      />
      <p className="field-hint">{labels.recheckNote}</p>
      <div className="field">
        <label htmlFor={addressId} className="field-label">
          {labels.fields.addressLine}
        </label>
        {error('addressLine') && (
          <p id={`${addressId}-error`} className="field-error">
            {error('addressLine')}
          </p>
        )}
        <textarea
          id={addressId}
          name="addressLine"
          rows={3}
          maxLength={300}
          required
          autoComplete="street-address"
          defaultValue={value('addressLine')}
          aria-invalid={error('addressLine') ? true : undefined}
          aria-describedby={error('addressLine') ? `${addressId}-error` : undefined}
          className="control"
        />
      </div>
      <div className="field">
        <label htmlFor={districtId} className="field-label">
          {labels.fields.district}
        </label>
        {error('district') && (
          <p id={`${districtId}-error`} className="field-error">
            {error('district')}
          </p>
        )}
        {/* Keyed on the value: React's form reset would otherwise put back the first default. */}
        <select
          key={value('district') ?? ''}
          id={districtId}
          name="district"
          aria-required="true"
          defaultValue={value('district') ?? ''}
          aria-invalid={error('district') ? true : undefined}
          aria-describedby={error('district') ? `${districtId}-error` : undefined}
          className="control"
        >
          <option value="" disabled>
            {labels.chooseDistrict}
          </option>
          {districts.map(([stored, label]) => (
            <option key={stored} value={stored}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <TextField
        label={labels.fields.pinCode}
        name="pinCode"
        autoComplete="postal-code"
        inputMode="numeric"
        dir="ltr"
        maxLength={10}
        required
        defaultValue={value('pinCode')}
        error={error('pinCode')}
      />
      <TextField
        label={labels.fields.occupation}
        name="occupation"
        maxLength={120}
        required
        defaultValue={value('occupation')}
        error={error('occupation')}
      />
      <TextField
        label={`${labels.fields.email} (${labels.optional})`}
        name="email"
        type="email"
        autoComplete="email"
        dir="ltr"
        maxLength={254}
        defaultValue={value('email')}
        error={error('email')}
      />
      <div className="actions">
        <SubmitButton workingLabel={labels.working}>{labels.save}</SubmitButton>
      </div>
    </form>
  )
}
