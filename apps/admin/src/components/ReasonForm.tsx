'use client'

import { useTranslations } from 'next-intl'
import { useMemo } from 'react'
import { Field } from './Field.tsx'
import { FormFeedback } from './FormFeedback.tsx'
import { SubmitButton } from './SubmitButton.tsx'
import { useFormAction, type FormAction } from './useFormAction.ts'

type Option = { readonly value: string; readonly label: string }

type Props = {
  readonly action: FormAction
  /** Values the action needs that the person does not type, such as the staff member's id. */
  readonly hidden: Readonly<Record<string, string>>
  readonly submitLabel: string
  /** A select shown before the reason, for example the role to grant. */
  readonly select?: {
    readonly name: string
    readonly label: string
    readonly placeholder: string
    readonly options: readonly Option[]
    /**
     * Shown in place of the fields when there is nothing to choose. The form stays mounted, so
     * the message from the change that emptied the list stays on screen.
     */
    readonly emptyText: string
  }
  /** Two submit buttons sharing one reason, for example approve and reject. */
  readonly choice?: { readonly name: string; readonly options: readonly Option[] }
  /** The id of the heading this form acts on, when several identical forms share a page. */
  readonly labelledBy?: string
  /** Replaces the audit-log hint, for example when the applicant will read the reason. */
  readonly reasonHint?: string
  /** The database limit for this reason: 300 for staff changes, 1000 for membership decisions. */
  readonly reasonMaxLength?: number
}

const STAFF_REASON_MAX_LENGTH = 300

/**
 * Every change to staff, roles and super admins needs a reason, which the database keeps in
 * the audit log. This form collects it, sends it with the hidden ids, and shows the outcome.
 */
export function ReasonForm({
  action,
  hidden,
  submitLabel,
  select,
  choice,
  labelledBy,
  reasonHint,
  reasonMaxLength = STAFF_REASON_MAX_LENGTH,
}: Props) {
  const selectName = select?.name
  const kept = useMemo(() => (selectName ? ['reason', selectName] : ['reason']), [selectName])
  const [state, formAction] = useFormAction(action, kept)
  const t = useTranslations('admin.form')
  if (select && select.options.length === 0) {
    return (
      <div className="stack">
        <p>{select.emptyText}</p>
        <FormFeedback state={state} />
      </div>
    )
  }
  return (
    <form action={formAction} className="stack" aria-labelledby={labelledBy}>
      {Object.entries(hidden).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {select ? (
        <Field
          label={select.label}
          name={select.name}
          error={state.fieldErrors?.[select.name]}
          render={(control) => (
            <select
              {...control}
              key={state.values?.[select.name] ?? ''}
              defaultValue={state.values?.[select.name] ?? ''}
              required
            >
              <option value="" disabled>
                {select.placeholder}
              </option>
              {select.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
        />
      ) : null}
      <Field
        label={t('reason')}
        name="reason"
        hint={reasonHint ?? t('reasonHint')}
        error={state.fieldErrors?.reason}
        render={(control) => (
          <textarea
            {...control}
            defaultValue={state.values?.reason}
            rows={2}
            minLength={3}
            maxLength={reasonMaxLength}
            required
          />
        )}
      />
      <FormFeedback state={state} />
      <div className="actions">
        {choice ? (
          choice.options.map((option, index) => (
            <SubmitButton
              key={option.value}
              name={choice.name}
              value={option.value}
              variant={index === 0 ? 'primary' : 'secondary'}
            >
              {option.label}
            </SubmitButton>
          ))
        ) : (
          <SubmitButton>{submitLabel}</SubmitButton>
        )}
      </div>
    </form>
  )
}
