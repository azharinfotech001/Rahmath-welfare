import en from '@rahmath/shared/messages/en.json'
import { describe, expect, test } from 'vitest'
import {
  FOOTER_LEGAL_NAV,
  PRIMARY_NAV,
  ROUTES,
  ROUTE_KEYS,
  isKnownPath,
  routePath,
} from './routes.ts'

describe('public routes', () => {
  test('are exactly the 14 routes in spec section 2, in order', () => {
    expect(ROUTE_KEYS.map((key) => ROUTES[key])).toEqual([
      '/',
      '/about',
      '/mission',
      '/bila-sudi-qarz',
      '/membership',
      '/welfare-programs',
      '/donations',
      '/announcements',
      '/faq',
      '/contact',
      '/login',
      '/register',
      '/privacy',
      '/terms',
    ])
  })

  test.each(ROUTE_KEYS)('%s has a navigation label, a title and a description', (key) => {
    expect(en.nav[key]).toBeTruthy()
    expect(en.pages[key].title).toBeTruthy()
    expect(en.pages[key].description).toBeTruthy()
  })

  test('navigation lists only known routes, each once', () => {
    const navigation = [...PRIMARY_NAV, ...FOOTER_LEGAL_NAV]
    expect(new Set(navigation).size).toBe(navigation.length)
    expect(navigation.every((key) => ROUTE_KEYS.includes(key))).toBe(true)
  })

  test('builds locale-prefixed paths, with the home page at the locale root', () => {
    expect(routePath('en', 'home')).toBe('/en')
    expect(routePath('ur', 'bilaSudiQarz')).toBe('/ur/bila-sudi-qarz')
  })
})

describe('isKnownPath', () => {
  test.each(['/en', '/ur/about', '/te/bila-sudi-qarz', '/en/terms'])(
    'accepts the page %s',
    (path) => {
      expect(isKnownPath(path)).toBe(true)
    },
  )

  test.each([
    '/',
    '/en/',
    '/en/nope',
    '/en/about/more',
    '/xx/about',
    '/about',
    '/en/about.json',
    '/EN/about',
  ])('rejects %s', (path) => {
    expect(isKnownPath(path)).toBe(false)
  })
})
