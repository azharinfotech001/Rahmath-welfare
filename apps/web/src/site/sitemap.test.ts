import { describe, expect, test } from 'vitest'
import { ROUTE_KEYS } from './routes.ts'
import { buildRobots, buildSitemap } from './sitemap.ts'

const SITE = 'https://example.org'
const LOCALE_COUNT = 3

describe('buildSitemap', () => {
  const entries = buildSitemap(SITE)

  test('lists every route in every language, once each', () => {
    expect(entries).toHaveLength(ROUTE_KEYS.length * LOCALE_COUNT)
    expect(new Set(entries.map((entry) => entry.url)).size).toBe(entries.length)
  })

  test('uses absolute URLs on the configured site', () => {
    expect(entries.every((entry) => entry.url.startsWith(`${SITE}/`))).toBe(true)
    expect(entries.map((entry) => entry.url)).toContain(`${SITE}/ur/bila-sudi-qarz`)
  })

  test('gives each entry its language alternates', () => {
    const about = entries.find((entry) => entry.url === `${SITE}/te/about`)
    expect(about?.alternates?.languages).toEqual({
      'en-IN': `${SITE}/en/about`,
      'ur-IN': `${SITE}/ur/about`,
      'te-IN': `${SITE}/te/about`,
      'x-default': `${SITE}/en/about`,
    })
  })
})

describe('buildRobots', () => {
  test('allows crawling except member pages, and points to the sitemap, once indexing is enabled', () => {
    const robots = buildRobots(SITE, true)
    expect(robots.rules).toEqual({
      userAgent: '*',
      allow: '/',
      disallow: ['/*/portal', '/*/verify/'],
    })
    expect(robots.sitemap).toBe(`${SITE}/sitemap.xml`)
  })

  test('blocks crawling while the site still shows placeholders', () => {
    const robots = buildRobots(SITE, false)
    expect(robots.rules).toEqual({ userAgent: '*', disallow: '/' })
    expect(robots.sitemap).toBeUndefined()
  })
})
