import type { FormState } from '../../../portal/forms.ts'

export interface LoginState extends FormState {
  readonly step: 'phone' | 'code'
  /** The number the code was sent to (E.164), carried to the second step. */
  readonly phone?: string
}

export const LOGIN_START: LoginState = { status: 'idle', step: 'phone' }
