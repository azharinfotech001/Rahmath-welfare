import {
  Noto_Naskh_Arabic,
  Noto_Nastaliq_Urdu,
  Noto_Sans,
  Noto_Sans_Telugu,
  Noto_Serif,
} from 'next/font/google'

// Self-hosted at build time: no request leaves for Google, so font-src stays 'self'.
// Only the Latin pair is preloaded; Urdu and Telugu download on the pages that use them.
const notoSans = Noto_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-noto-sans' })
const notoSerif = Noto_Serif({ subsets: ['latin'], display: 'swap', variable: '--font-noto-serif' })
const notoNaskhArabic = Noto_Naskh_Arabic({
  subsets: ['arabic'],
  display: 'swap',
  preload: false,
  variable: '--font-noto-naskh-arabic',
})
const notoNastaliqUrdu = Noto_Nastaliq_Urdu({
  subsets: ['arabic'],
  display: 'swap',
  preload: false,
  variable: '--font-noto-nastaliq-urdu',
})
const notoSansTelugu = Noto_Sans_Telugu({
  subsets: ['telugu'],
  display: 'swap',
  preload: false,
  variable: '--font-noto-sans-telugu',
})

export const FONT_VARIABLES = [
  notoSans,
  notoSerif,
  notoNaskhArabic,
  notoNastaliqUrdu,
  notoSansTelugu,
]
  .map((font) => font.variable)
  .join(' ')
