import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, test } from 'vitest'
import { Notice } from './Notice.tsx'
import { SectionHeading } from './SectionHeading.tsx'
import { ToBeConfirmed } from './ToBeConfirmed.tsx'

describe('ToBeConfirmed', () => {
  test('shows the translated label as visible text, not colour alone', () => {
    const html = renderToStaticMarkup(<ToBeConfirmed label="To be confirmed" />)
    expect(html).toContain('>To be confirmed<')
    expect(html).toContain('data-placeholder="true"')
  })

  test('names the missing fact for screen readers when a field is given', () => {
    const html = renderToStaticMarkup(
      <ToBeConfirmed label="To be confirmed" field="Registration number" />,
    )
    expect(html).toContain('Registration number')
    expect(html).toContain('To be confirmed')
  })

  test('uses the dark-surface style on navy', () => {
    const html = renderToStaticMarkup(<ToBeConfirmed label="To be confirmed" surface="dark" />)
    expect(html).toContain('tbc-dark')
  })
})

describe('Notice', () => {
  test('is announced as a note with its title and body', () => {
    const html = renderToStaticMarkup(
      <Notice title="Draft translation">Please read the English version if unsure.</Notice>,
    )
    expect(html).toMatch(/^<aside[^>]*role="note"/)
    expect(html).toContain('Draft translation')
    expect(html).toContain('Please read the English version if unsure.')
  })

  test('labels the note with its own title', () => {
    const html = renderToStaticMarkup(<Notice title="Not yet open">Body</Notice>)
    const labelledBy = /aria-labelledby="([^"]+)"/.exec(html)?.[1]
    expect(labelledBy).toBeTruthy()
    expect(html).toContain(`id="${labelledBy}"`)
  })
})

describe('SectionHeading', () => {
  test('renders the requested heading level with an id for in-page links', () => {
    const html = renderToStaticMarkup(
      <SectionHeading level={2} id="how-it-works">
        How it works
      </SectionHeading>,
    )
    expect(html).toMatch(/^<h2[^>]*id="how-it-works"/)
    expect(html).toContain('How it works')
  })

  test('supports third-level headings', () => {
    const html = renderToStaticMarkup(<SectionHeading level={3}>Eligibility</SectionHeading>)
    expect(html).toMatch(/^<h3/)
  })
})
