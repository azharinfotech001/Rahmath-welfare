import 'server-only'

export interface LoggedError {
  readonly name?: unknown
  readonly code?: unknown
  readonly status?: unknown
  readonly message?: unknown
}

/** Only these fields of an error are logged: never the submitted form, tokens or passwords. */
export function describeError(error: unknown): LoggedError {
  if (typeof error === 'object' && error !== null) {
    const { name, code, status, message } = error as LoggedError
    return { name, code, status, message }
  }
  return { message: String(error) }
}

/** A server log line for a failure the staff member only sees as "something went wrong". */
export function logServerError(context: string, error: unknown): void {
  console.error(`[admin] ${context}`, describeError(error))
}
