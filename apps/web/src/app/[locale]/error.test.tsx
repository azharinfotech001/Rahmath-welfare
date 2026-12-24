import { NextIntlClientProvider } from 'next-intl'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MESSAGES } from '../../i18n/messages.ts'
import ErrorPage from './error.tsx'

const SECRET = 'connection refused at 10.0.0.5'

function render(): string {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale="ur" messages={MESSAGES.ur}>
      <ErrorPage error={new Error(SECRET)} retry={() => undefined} />
    </NextIntlClientProvider>,
  )
}

describe('page error view', () => {
  it('explains the failure in the reader’s language and offers a retry button', () => {
    const html = render()
    expect(html).toContain(`<h1 class="section-heading">${MESSAGES.ur.errors.errorTitle}</h1>`)
    expect(html).toContain(MESSAGES.ur.errors.errorBody)
    expect(html).toMatch(
      new RegExp(`<button type="button"[^>]*>${MESSAGES.ur.errors.retry}</button>`),
    )
  })

  it('never shows the error details', () => {
    expect(render()).not.toContain(SECRET)
  })
})
