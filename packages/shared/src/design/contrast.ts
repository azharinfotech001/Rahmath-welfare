/** WCAG 2.2 minimum contrast for normal-size text (success criterion 1.4.3, level AA). */
export const WCAG_AA_NORMAL_TEXT = 4.5
/** WCAG 2.2 minimum contrast for large text and meaningful graphics (1.4.3 and 1.4.11). */
export const WCAG_AA_LARGE_TEXT = 3

const HEX_COLOUR = /^#[0-9a-f]{6}$/i
const CHANNEL_MAX = 255
const LUMINANCE_OFFSET = 0.05

function linearChannel(hexPair: string): number {
  const srgb = Number.parseInt(hexPair, 16) / CHANNEL_MAX
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
}

function relativeLuminance(colour: string): number {
  if (!HEX_COLOUR.test(colour)) {
    throw new RangeError(`Expected a colour like #075E45, received "${colour}"`)
  }
  const red = linearChannel(colour.slice(1, 3))
  const green = linearChannel(colour.slice(3, 5))
  const blue = linearChannel(colour.slice(5, 7))
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/** WCAG contrast ratio between two #RRGGBB colours, from 1 (none) to 21 (black on white). */
export function contrastRatio(foreground: string, background: string): number {
  const first = relativeLuminance(foreground)
  const second = relativeLuminance(background)
  const lighter = Math.max(first, second)
  const darker = Math.min(first, second)
  return (lighter + LUMINANCE_OFFSET) / (darker + LUMINANCE_OFFSET)
}
