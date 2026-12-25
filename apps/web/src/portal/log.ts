import 'server-only'

interface LoggedError {
  readonly name?: unknown
  readonly code?: unknown
  readonly status?: unknown
  readonly message?: unknown
}

/** Only these fields of an error are logged: never the submitted form, files, codes or tokens. */
export function describeError(error: unknown): LoggedError {
  if (typeof error === 'object' && error !== null) {
    const { name, code, status, message } = error as LoggedError
    return { name, code, status, message }
  }
  return { message: String(error) }
}

/**
 * A server log line for a failure the member only sees as "something went wrong". `ids` is for
 * identifiers someone must act on (a storage path made of two ids); never personal data.
 */
export function logServerError(
  context: string,
  error: unknown,
  ids?: Readonly<Record<string, string>>,
): void {
  console.error(`[web] ${context}`, { ...describeError(error), ...ids })
}
