import 'server-only'
import { authErrorKey, classifyDatabaseError, type DatabaseErrorLike } from '../auth/errors.ts'
import { logServerError } from '../log.ts'
import { failure, fromDatabaseFailure, type FormState } from './state.ts'

const UNEXPECTED = 'admin.errors.unexpected'

/** The form state for a failed database call; unexpected failures are logged on the server. */
export function databaseErrorState(context: string, error: DatabaseErrorLike | null): FormState {
  const failed = classifyDatabaseError(error)
  if (failed.kind === 'unexpected') {
    logServerError(context, error)
  }
  return fromDatabaseFailure(failed)
}

/** The form state for a failed Supabase Auth call; unrecognised codes are logged on the server. */
export function authErrorState(
  context: string,
  error: { readonly code?: string | undefined } | null,
): FormState {
  const key = authErrorKey(error)
  if (key === UNEXPECTED) {
    logServerError(context, error)
  }
  return failure(key)
}
