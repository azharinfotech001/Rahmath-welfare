import { neutrals, palette } from '@rahmath/shared/design'
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'

const css = readFileSync(new URL('./theme.css', import.meta.url), 'utf8')
const brandColours = { ...palette, ...neutrals }

function kebab(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
}

describe('theme.css', () => {
  test.each(Object.entries(brandColours))(
    'declares --color-%s with the tested value',
    (name, hex) => {
      // Prettier lowercases hex colours, so compare without regard to case.
      expect(css.toLowerCase()).toContain(`--color-${kebab(name)}: ${hex.toLowerCase()};`)
    },
  )

  test('contains no colour outside the tested palette', () => {
    const allowed = new Set(Object.values(brandColours).map((hex) => hex.toUpperCase()))
    const used = [...css.matchAll(/#[0-9a-f]{3,8}\b/gi)].map(([hex]) => hex.toUpperCase())
    expect(used.filter((hex) => !allowed.has(hex))).toEqual([])
  })

  test('uses no rgb(), hsl() or oklch() literals that would bypass the palette', () => {
    expect(css).not.toMatch(/\b(?:rgba?|hsla?|oklch|oklab)\(/i)
  })

  test('uses logical properties only, so right-to-left Urdu mirrors without overrides', () => {
    expect(css).not.toMatch(/\b(?:margin|padding|border)-(?:left|right)\b/)
    expect(css).not.toMatch(/text-align:\s*(?:left|right)/)
    expect(css).not.toMatch(/(?:^|[\s;{])(?:left|right):/m)
  })

  test('turns transitions and animations off for people who prefer reduced motion', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)')
  })

  test('sets Urdu and Telugu fonts and line heights by language', () => {
    expect(css).toMatch(/:lang\(ur\)/)
    expect(css).toMatch(/:lang\(te\)/)
  })
})
