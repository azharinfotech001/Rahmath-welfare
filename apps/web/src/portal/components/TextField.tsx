import { useId, type InputHTMLAttributes } from 'react'

interface Props {
  readonly label: string
  readonly name: string
  readonly error?: string | undefined
  readonly hint?: string | undefined
  readonly defaultValue?: string | undefined
  readonly type?: 'text' | 'tel' | 'email' | 'date'
  readonly autoComplete?: string
  readonly inputMode?: InputHTMLAttributes<HTMLInputElement>['inputMode']
  readonly required?: boolean
  readonly maxLength?: number
  /** Phone numbers, codes and PIN codes read left to right in every language. */
  readonly dir?: 'ltr' | 'auto'
  /** Takes focus after the form's action succeeds (see FormFeedback). */
  readonly focusAfterSuccess?: boolean
}

/** A labelled input whose hint and error are read with it (aria-describedby). */
export function TextField({
  label,
  name,
  error,
  hint,
  defaultValue,
  type = 'text',
  autoComplete,
  inputMode,
  required,
  maxLength,
  dir,
  focusAfterSuccess,
}: Props) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ')
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="field-hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="field-error">
          {error}
        </p>
      )}
      <input
        id={id}
        name={name}
        type={type}
        defaultValue={defaultValue}
        autoComplete={autoComplete}
        inputMode={inputMode}
        // An empty required date counts as "invalid" to screen readers before anything is typed;
        // aria-required says the same without that. The server checks every field anyway.
        required={type === 'date' ? undefined : required}
        aria-required={type === 'date' && required ? true : undefined}
        maxLength={maxLength}
        dir={dir}
        data-focus-after-success={focusAfterSuccess ? true : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className="control"
      />
    </div>
  )
}
