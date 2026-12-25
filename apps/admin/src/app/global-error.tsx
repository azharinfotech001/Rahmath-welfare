'use client'

import './globals.css'

type Props = {
  readonly error: unknown
  readonly retry: () => void
}

/**
 * Last resort when the root layout itself fails, so no translations are available.
 * Class names only: the CSP forbids inline styles. Details stay in the server log.
 */
export default function GlobalError({ retry }: Props) {
  return (
    <html lang="en-IN" dir="ltr">
      <body>
        <main className="admin-main stack">
          <title>Something went wrong | Staff administration</title>
          <h1>Something went wrong</h1>
          <p>This page could not be shown. Please try again.</p>
          <button type="button" className="btn btn-primary" onClick={() => retry()}>
            Try again
          </button>
        </main>
      </body>
    </html>
  )
}
