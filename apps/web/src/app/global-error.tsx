'use client'

import './globals.css'

type Props = {
  error: unknown
  retry: () => void
}

/**
 * Last resort when the language layout itself fails, so no translations are available.
 * Class names only: the CSP forbids inline styles. Details stay in the server log.
 */
export default function GlobalError({ retry }: Props) {
  return (
    <html lang="en-IN" dir="ltr">
      <body>
        <main className="mx-auto max-w-6xl px-4 py-16">
          <title>Something went wrong | Rahmath Welfare Society</title>
          <h1>Something went wrong</h1>
          <p className="mt-4">This page could not be shown. Please try again.</p>
          <button type="button" className="btn btn-primary mt-6" onClick={() => retry()}>
            Try again
          </button>
        </main>
      </body>
    </html>
  )
}
