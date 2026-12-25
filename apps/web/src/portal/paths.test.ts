import { describe, expect, it } from 'vitest'
import {
  isCardImagePath,
  isPortalPath,
  isVerifyPath,
  portalPath,
  verifyPath,
  verifyTokenOf,
} from './paths.ts'

const TOKEN = '0123456789abcdef0123456789abcdef'

describe('portal paths', () => {
  it('spells each portal page under its language', () => {
    expect(portalPath('en', 'home')).toBe('/en/portal')
    expect(portalPath('ur', 'documents')).toBe('/ur/portal/documents')
    expect(portalPath('te', 'cardImage')).toBe('/te/portal/card/image')
  })

  it.each([
    '/en/portal',
    '/ur/portal/application',
    '/te/portal/declaration',
    '/en/portal/card/image',
  ])('knows %s needs a signed-in member', (path) => {
    expect(isPortalPath(path)).toBe(true)
  })

  it.each(['/portal', '/en/portal/', '/fr/portal', '/en/portal/nope', '/en/about'])(
    'does not count %s',
    (path) => {
      expect(isPortalPath(path)).toBe(false)
    },
  )
})

describe('card image path', () => {
  it('is the card image in each language and nothing else', () => {
    expect(isCardImagePath('/en/portal/card/image')).toBe(true)
    expect(isCardImagePath('/ur/portal/card/image')).toBe(true)
    expect(isCardImagePath('/en/portal/card')).toBe(false)
    expect(isCardImagePath('/fr/portal/card/image')).toBe(false)
    expect(isCardImagePath('/en/portal/card/image/')).toBe(false)
  })
})

describe('card check paths', () => {
  it('builds and reads the public check address of a card', () => {
    expect(verifyPath('ur', TOKEN)).toBe(`/ur/verify/${TOKEN}`)
    expect(isVerifyPath(`/en/verify/${TOKEN}`)).toBe(true)
    expect(verifyTokenOf(TOKEN)).toBe(TOKEN)
  })

  it.each([
    `/en/verify/${TOKEN.toUpperCase()}`,
    `/en/verify/${TOKEN}0`,
    `/en/verify/${TOKEN.slice(1)}`,
    `/xx/verify/${TOKEN}`,
    `/en/verify/${TOKEN}/more`,
  ])('refuses %s', (path) => {
    expect(isVerifyPath(path)).toBe(false)
  })

  it('reads no token from anything but 32 lower-case hex digits', () => {
    expect(verifyTokenOf('not-a-token')).toBeNull()
    expect(verifyTokenOf(`${TOKEN}\n`)).toBeNull()
  })
})
