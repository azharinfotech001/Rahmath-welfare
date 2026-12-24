/** Brand palette from spec section 1. Do not change without updating the specification. */
export const palette = {
  emerald: '#075E45',
  navy: '#102A43',
  gold: '#D4AF6A',
  offWhite: '#F8FAF8',
  white: '#FFFFFF',
} as const

/**
 * The only colours added to the spec palette: a navy-family slate for secondary text and a light
 * line for borders and dividers. The line colour is decorative and never carries text.
 */
export const neutrals = {
  slate: '#486581',
  line: '#D9E2EC',
} as const

export type PaletteColour =
  (typeof palette)[keyof typeof palette] | (typeof neutrals)[keyof typeof neutrals]

export interface TextPair {
  readonly name: string
  readonly foreground: PaletteColour
  readonly background: PaletteColour
}

/**
 * Foreground/background combinations allowed for text. Each is tested to meet WCAG AA (4.5:1).
 * Gold on white or off-white (about 2.1:1) is deliberately absent: gold is an accent colour,
 * and is used for text only on navy.
 */
export const APPROVED_TEXT_PAIRS: readonly TextPair[] = [
  { name: 'navy on white', foreground: palette.navy, background: palette.white },
  { name: 'navy on off-white', foreground: palette.navy, background: palette.offWhite },
  { name: 'emerald on white', foreground: palette.emerald, background: palette.white },
  { name: 'emerald on off-white', foreground: palette.emerald, background: palette.offWhite },
  { name: 'slate on white', foreground: neutrals.slate, background: palette.white },
  { name: 'slate on off-white', foreground: neutrals.slate, background: palette.offWhite },
  { name: 'white on emerald', foreground: palette.white, background: palette.emerald },
  { name: 'white on navy', foreground: palette.white, background: palette.navy },
  { name: 'off-white on navy', foreground: palette.offWhite, background: palette.navy },
  { name: 'gold on navy', foreground: palette.gold, background: palette.navy },
]
