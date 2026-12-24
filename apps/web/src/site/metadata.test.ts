import { describe, expect, test } from 'vitest'
import { alternatesFor, buildPageMetadata } from './metadata.ts'

describe('alternatesFor', () => {
  test('gives the canonical URL of the page in the current language', () => {
    expect(alternatesFor('ur', 'about').canonical).toBe('/ur/about')
  })

  test('lists every language version with an Indian hreflang, plus x-default in English', () => {
    expect(alternatesFor('te', 'faq').languages).toEqual({
      'en-IN': '/en/faq',
      'ur-IN': '/ur/faq',
      'te-IN': '/te/faq',
      'x-default': '/en/faq',
    })
  })

  test('uses the locale root for the home page', () => {
    expect(alternatesFor('en', 'home').languages['ur-IN']).toBe('/ur')
  })
})

describe('buildPageMetadata', () => {
  const base = {
    title: 'About us',
    description: 'Who we are.',
    siteName: 'Rahmath Welfare Society',
  } as const

  test('gives a page the full title "Page | Society", and the page description', () => {
    const metadata = buildPageMetadata({ ...base, locale: 'en', key: 'about', isIndexable: true })
    expect(metadata.title).toBe('About us | Rahmath Welfare Society')
    expect(metadata.description).toBe('Who we are.')
  })

  test('gives the home page a title that leads with the society name', () => {
    const metadata = buildPageMetadata({ ...base, locale: 'en', key: 'home', isIndexable: true })
    expect(metadata.title).toBe('Rahmath Welfare Society: About us')
  })

  test('carries canonical and hreflang alternates', () => {
    const metadata = buildPageMetadata({ ...base, locale: 'ur', key: 'about', isIndexable: true })
    expect(metadata.alternates).toEqual(alternatesFor('ur', 'about'))
  })

  test('describes the page for Open Graph in its own language', () => {
    const metadata = buildPageMetadata({ ...base, locale: 'te', key: 'faq', isIndexable: true })
    expect(metadata.openGraph).toEqual({
      type: 'website',
      siteName: 'Rahmath Welfare Society',
      title: 'About us',
      description: 'Who we are.',
      url: '/te/faq',
      locale: 'te_IN',
      alternateLocale: ['en_IN', 'ur_IN'],
      images: [
        { url: '/opengraph-image', width: 1200, height: 630, alt: 'Rahmath Welfare Society' },
      ],
    })
  })

  test('asks search engines not to index or follow while the site is not indexable', () => {
    const metadata = buildPageMetadata({ ...base, locale: 'en', key: 'about', isIndexable: false })
    expect(metadata.robots).toEqual({ index: false, follow: false })
  })

  test('sets no robots rule once the site is indexable', () => {
    const metadata = buildPageMetadata({ ...base, locale: 'en', key: 'about', isIndexable: true })
    expect(metadata.robots).toBeUndefined()
  })
})
