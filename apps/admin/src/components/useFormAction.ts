'use client'

import { useActionState, useMemo } from 'react'
import { IDLE, readForm, type FormState } from '../forms/state.ts'

export type FormAction = (state: FormState, formData: FormData) => Promise<FormState>

/**
 * React resets a form after its action runs, even when the action refused the input. On an
 * error this copies back what was typed in the named fields, so the form can show it again.
 * Done in the browser from its own form data: nothing is echoed by the server, and fields
 * that are not listed (passwords, codes) are never kept.
 */
export function rememberValues(action: FormAction, fields: readonly string[]): FormAction {
  return async (state, formData) => {
    const result = await action(state, formData)
    if (result.status !== 'error') {
      return result
    }
    const values = Object.fromEntries(
      Object.entries(readForm(formData, fields)).filter(
        (entry): entry is [string, string] => entry[1] !== undefined,
      ),
    )
    return { ...result, values }
  }
}

/**
 * useActionState for a server action whose form keeps the named fields after a refusal. Pass
 * `fields` as a module-level constant so the wrapped action stays the same between renders.
 */
export function useFormAction(action: FormAction, fields: readonly string[]) {
  const remembering = useMemo(() => rememberValues(action, fields), [action, fields])
  return useActionState(remembering, IDLE)
}
