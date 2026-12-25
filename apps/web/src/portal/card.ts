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

/** Room for the name beside the QR code: the card less both margins, the code and a gap. */
const QR_GAP = 32
export const NAME_WIDTH = WIDTH - 2 * MARGIN - QR_SIZE - QR_GAP
/** A cautious average glyph width, as a share of the font size, for bold Latin, Naskh and Telugu. */
const GLYPH_WIDTH = 0.62
/** Largest first; the name takes the first size at which it fits, wrapped at spaces. */
const SMALLEST_NAME = { fontSize: 24, maxLines: 3 } as const
const NAME_STEPS = [
  { fontSize: 38, maxLines: 2 },
  { fontSize: 30, maxLines: 2 },
  SMALLEST_NAME,
] as const
const NAME_TOP = 204
const LINE_HEIGHT = 1.2

export interface NameLine {
  readonly text: string
  /** Drawn squeezed to NAME_WIDTH, because even the smallest size would overrun the QR code. */
  readonly isSqueezed: boolean
}

export interface NameLayout {
  readonly fontSize: number
  readonly lines: readonly NameLine[]
}

const charsPerLine = (fontSize: number): number => Math.floor(NAME_WIDTH / (fontSize * GLYPH_WIDTH))

function wrapWords(words: readonly string[], maxChars: number): readonly string[] {
  return words.reduce<readonly string[]>((lines, word) => {
    const last = lines.at(-1)
    return last !== undefined && `${last} ${word}`.length <= maxChars
      ? [...lines.slice(0, -1), `${last} ${word}`]
      : [...lines, word]
  }, [])
}

/**
 * How the member's name is drawn beside the QR code, so that no name runs under it (names may
 * be 120 characters). Every word is kept: a name that will not fit at the smallest size puts
 * the rest on its last line and squeezes that line to the free width.
 */
export function layoutName(fullName: string): NameLayout {
  const words = fullName.trim().split(/\s+/)
  for (const step of NAME_STEPS) {
    const maxChars = charsPerLine(step.fontSize)
    const lines = wrapWords(words, maxChars)
    if (lines.length <= step.maxLines && lines.every((line) => line.length <= maxChars)) {
      return {
        fontSize: step.fontSize,
        lines: lines.map((text) => ({ text, isSqueezed: false })),
      }
    }
  }
  const smallest = SMALLEST_NAME
  const maxChars = charsPerLine(smallest.fontSize)
  const wrapped = wrapWords(words, maxChars)
  const kept =
    wrapped.length <= smallest.maxLines
      ? wrapped
      : [...wrapped.slice(0, smallest.maxLines - 1), wrapped.slice(smallest.maxLines - 1).join(' ')]
  return {
    fontSize: smallest.fontSize,
    lines: kept.map((text) => ({ text, isSqueezed: text.length > maxChars })),
  }
}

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
  const name = layoutName(input.fullName)
  const nameLines = name.lines.map((line, index) => {
    const y = Math.round(NAME_TOP + name.fontSize + index * name.fontSize * LINE_HEIGHT)
    const squeeze = line.isSqueezed
      ? ` textLength="${NAME_WIDTH}" lengthAdjust="spacingAndGlyphs"`
      : ''
    return `<text x="${textX}" y="${y}" font-size="${name.fontSize}" font-weight="700" fill="${INK}" direction="${input.direction}"${squeeze}>${escapeXml(line.text)}</text>`
  })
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
    ...nameLines,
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
