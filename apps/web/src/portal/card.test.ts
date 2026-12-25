import { describe, expect, it } from 'vitest'
import { buildCardSvg, escapeXml, type CardInput } from './card.ts'

const input: CardInput = {
  fullName: 'Ayesha Begum',
  memberNo: 'RWS-M-000042',
  startedOn: '25 Dec 2026',
  verifyUrl: 'https://example.org/en/verify/0123456789abcdef0123456789abcdef',
  direction: 'ltr',
  text: {
    society: 'Rahmath Welfare Society',
    title: 'Membership card',
    name: 'Name',
    memberNo: 'Member ID',
    since: 'Member since',
    scan: 'Scan to check this card',
  },
}

describe('escapeXml', () => {
  it('escapes the five XML special characters', () => {
    expect(escapeXml(`<a href="x" title='y'>&</a>`)).toBe(
      '&lt;a href=&quot;x&quot; title=&apos;y&apos;&gt;&amp;&lt;/a&gt;',
    )
  })
})

describe('buildCardSvg', () => {
  it('is a standalone SVG with the member details as text', () => {
    const svg = buildCardSvg(input)
    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true)
    expect(svg).toContain('>Ayesha Begum<')
    expect(svg).toContain('>RWS-M-000042<')
    expect(svg).toContain('>25 Dec 2026<')
    expect(svg).toContain('>Membership card<')
  })

  it('draws the QR code as a path and never prints the verification address', () => {
    const svg = buildCardSvg(input)
    expect(svg).toMatch(/<path d="M\d+ \d+h1v1h-1z/)
    expect(svg).not.toContain('verify/')
  })

  it('draws the same QR code for the same address', () => {
    expect(buildCardSvg(input)).toBe(buildCardSvg(input))
    expect(buildCardSvg({ ...input, verifyUrl: `${input.verifyUrl.slice(0, -1)}0` })).not.toBe(
      buildCardSvg(input),
    )
  })

  it('escapes whatever the member typed as their name', () => {
    const svg = buildCardSvg({ ...input, fullName: '<script>alert(1)</script> & "x"' })
    expect(svg).not.toContain('<script>')
    expect(svg).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;x&quot;')
  })

  it('has no scripts, event handlers or external references', () => {
    const svg = buildCardSvg(input)
    expect(svg).not.toMatch(/<script|\son\w+=|href=|<image|<foreignObject/i)
  })

  it('lays the card out right to left for Urdu, keeping the member ID left to right', () => {
    const svg = buildCardSvg({ ...input, direction: 'rtl', fullName: 'عائشہ بیگم' })
    expect(svg).toContain('direction="rtl"')
    expect(svg).toContain('>عائشہ بیگم<')
    expect(svg).toMatch(/direction="ltr"[^>]*>RWS-M-000042</)
  })
})
