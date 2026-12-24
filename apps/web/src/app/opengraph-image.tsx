import en from '@rahmath/shared/messages/en.json'
import { palette } from '@rahmath/shared/design'
import { ImageResponse } from 'next/og'

// The shared preview card for links to any page: the society's name and the spec's tagline
// on navy, with the gold ledger rule. No logo until the society supplies one (O6).
export const alt = en.site.name
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: '0 96px',
        backgroundColor: palette.navy,
        color: palette.offWhite,
      }}
    >
      <div style={{ width: 120, height: 8, backgroundColor: palette.gold, marginBottom: 40 }} />
      <div style={{ fontSize: 76, fontWeight: 700 }}>{en.site.name}</div>
      <div style={{ fontSize: 40, marginTop: 28, color: palette.gold }}>{en.site.tagline}</div>
      <div style={{ fontSize: 32, marginTop: 48 }}>{en.site.location}</div>
    </div>,
    size,
  )
}
