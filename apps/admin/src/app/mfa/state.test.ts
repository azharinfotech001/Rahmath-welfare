import { describe, expect, it } from 'vitest'
import { groupSecret, isSvgDataUrl } from './state.ts'

describe('isSvgDataUrl', () => {
  it('accepts an SVG data URL', () => {
    expect(isSvgDataUrl('data:image/svg+xml;utf-8,<svg></svg>')).toBe(true)
  })

  it.each(['javascript:alert(1)', 'https://example.com/qr.svg', 'data:text/html,<p>'])(
    'rejects %s',
    (value) => {
      expect(isSvgDataUrl(value)).toBe(false)
    },
  )
})

describe('groupSecret', () => {
  it('splits the secret into groups of four', () => {
    expect(groupSecret('ABCDEFGHIJKLMN')).toBe('ABCD EFGH IJKL MN')
  })

  it('adds no trailing space when the length is a multiple of four', () => {
    expect(groupSecret('ABCDEFGH')).toBe('ABCD EFGH')
  })
})
