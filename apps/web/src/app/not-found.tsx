import type { Metadata } from 'next'
import Link from 'next/link'
import './globals.css'

export const metadata: Metadata = { title: 'Page not found | Rahmath Welfare Society' }

// Reached only for paths outside the locale routes, before a language is known.
export default function GlobalNotFound() {
  return (
    <html lang="en-IN" dir="ltr">
      <body>
        <main className="mx-auto max-w-6xl px-4 py-16">
          <h1>Page not found</h1>
          <p className="mt-4">
            <Link href="/en">Go to the home page</Link>
          </p>
        </main>
      </body>
    </html>
  )
}
