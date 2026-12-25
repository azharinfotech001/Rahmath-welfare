/** The authenticator set-up step: nothing yet, a failure, or a new factor waiting for its first code. */
export type EnrolState =
  | { readonly status: 'idle' }
  | { readonly status: 'error'; readonly messageKey: string }
  | {
      readonly status: 'ready'
      readonly factorId: string
      /** An SVG data URL from Supabase Auth; img-src allows data: (packages/shared/src/security). */
      readonly qrCode: string
      /** For typing into the app by hand. Shown once; never stored or logged here. */
      readonly secret: string
    }

export const ENROL_IDLE: EnrolState = { status: 'idle' }

const SVG_DATA_URL = 'data:image/svg+xml'

/** Only an SVG data URL may become the QR image's src. */
export const isSvgDataUrl = (value: string): boolean => value.startsWith(SVG_DATA_URL)

/** The secret in groups of four, which is easier to type correctly. */
export const groupSecret = (secret: string): string => secret.replace(/(.{4})(?=.)/g, '$1 ')
