import QRCode from 'qrcode'

export interface CardText {
  readonly society: string
  readonly title: string
  readonly name: string
  readonly memberNo: string
  readonly since: string
  readonly scan: string
}

export interface CardInput {
  readonly fullName: string
  readonly memberNo: string
  /** Already formatted for the reader's language. */
  readonly startedOn: string
  /** What the QR code encodes: the public check page for this card's random token (S14). */
  readonly verifyUrl: string
  readonly direction: 'ltr' | 'rtl'
  readonly text: CardText
}

// A card is 85.6 mm × 54 mm; this is the same shape at 10 units per millimetre.
const WIDTH = 856
const HEIGHT = 540
const MARGIN = 48
const QR_SIZE = 220
const QR_TOP = 196
const NAVY = '#102a43'
const GOLD = '#d4af6a'
const INK = '#102a43'
const MUTED = '#486581'
const PAPER = '#f8faf8'
const FONTS = "'Noto Sans', 'Noto Naskh Arabic', 'Noto Sans Telugu', sans-serif"

const XML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
}

export function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => XML_ESCAPES[character] ?? character)
}

/** The QR code's dark modules as one path, one unit per module, with a four-module quiet zone. */
function qrPath(url: string): { readonly path: string; readonly modules: number } {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: 'M' })
  const quiet = 4
  let path = ''
  for (let row = 0; row < modules.size; row += 1) {
    for (let column = 0; column < modules.size; column += 1) {
      if (modules.get(row, column)) {
        path += `M${column + quiet} ${row + quiet}h1v1h-1z`
      }
    }
  }
  return { path, modules: modules.size + quiet * 2 }
}

/**
 * The membership card as a standalone SVG (ADR-0009). Text stays text, so the browser shapes
 * Urdu and Telugu names; every value is XML-escaped; nothing is loaded from anywhere.
 */
export function buildCardSvg(input: CardInput): string {
  const isRtl = input.direction === 'rtl'
  const textX = isRtl ? WIDTH - MARGIN : MARGIN
  const qrX = isRtl ? MARGIN : WIDTH - MARGIN - QR_SIZE
  const qr = qrPath(input.verifyUrl)
  const scale = QR_SIZE / qr.modules
  const t = input.text
  const text = (y: number, size: number, fill: string, value: string, weight = 400): string =>
    `<text x="${textX}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" direction="${input.direction}">${escapeXml(value)}</text>`
  // The member ID reads left to right in every language; in the right-to-left layout it is
  // right-aligned under its label.
  const memberNo = `<text x="${textX}" y="392" font-size="34" font-weight="700" fill="${INK}" direction="ltr" text-anchor="${isRtl ? 'end' : 'start'}" font-family="'Noto Sans Mono', monospace">${escapeXml(input.memberNo)}</text>`

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" font-family="${FONTS}" role="img" aria-label="${escapeXml(t.title)}">`,
    `<rect width="${WIDTH}" height="${HEIGHT}" rx="28" fill="${PAPER}" stroke="${NAVY}" stroke-width="4"/>`,
    `<path d="M0 28a28 28 0 0 1 28-28h${WIDTH - 56}a28 28 0 0 1 28 28v100h-${WIDTH}z" fill="${NAVY}"/>`,
    text(72, 34, '#ffffff', t.society, 700),
    text(110, 24, GOLD, t.title),
    text(196, 20, MUTED, t.name),
    text(240, 38, INK, input.fullName, 700),
    text(348, 20, MUTED, t.memberNo),
    memberNo,
    text(452, 20, MUTED, t.since),
    text(488, 26, INK, input.startedOn),
    `<rect x="${qrX - 8}" y="${QR_TOP - 8}" width="${QR_SIZE + 16}" height="${QR_SIZE + 16}" rx="12" fill="#ffffff"/>`,
    `<g transform="translate(${qrX} ${QR_TOP}) scale(${scale})" fill="${NAVY}"><path d="${qr.path}"/></g>`,
    `<text x="${qrX + QR_SIZE / 2}" y="${QR_TOP + QR_SIZE + 40}" font-size="18" fill="${MUTED}" text-anchor="middle" direction="${input.direction}">${escapeXml(t.scan)}</text>`,
    '</svg>',
  ].join('')
}
