/** The largest document an applicant may upload: the bucket limit and the database check. */
export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024

export type DocumentMimeType = 'image/jpeg' | 'image/png' | 'application/pdf'

export type UploadCheck =
  | {
      readonly ok: true
      readonly mimeType: DocumentMimeType
      readonly sizeBytes: number
      /** Lower-case hex, as member_documents.sha256 stores it. */
      readonly sha256: string
      /** The checked bytes: these, and only these, are stored. */
      readonly content: Uint8Array
    }
  | { readonly ok: false; readonly reason: 'missing' | 'empty' | 'tooLarge' | 'type' }

const SIGNATURES: ReadonlyArray<readonly [DocumentMimeType, readonly number[]]> = [
  ['image/png', [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ['image/jpeg', [0xff, 0xd8, 0xff]],
  ['application/pdf', [0x25, 0x50, 0x44, 0x46, 0x2d]], // "%PDF-"
]

/**
 * The document type the file's first bytes show, or null. The declared type and the file name
 * are never trusted: a program renamed to "id.pdf" has no PDF signature (ADR-0009).
 */
export function sniffDocumentType(content: Uint8Array): DocumentMimeType | null {
  for (const [mimeType, signature] of SIGNATURES) {
    if (signature.every((byte, index) => content[index] === byte)) {
      return mimeType
    }
  }
  return null
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Checks an uploaded form value before anything is stored: present, not empty, small enough, real type. */
export async function checkUpload(value: unknown): Promise<UploadCheck> {
  if (!(value instanceof Blob)) {
    return { ok: false, reason: 'missing' }
  }
  if (value.size === 0) {
    return { ok: false, reason: 'empty' }
  }
  if (value.size > MAX_DOCUMENT_BYTES) {
    return { ok: false, reason: 'tooLarge' }
  }
  const content = new Uint8Array(await value.arrayBuffer())
  const mimeType = sniffDocumentType(content)
  if (!mimeType) {
    return { ok: false, reason: 'type' }
  }
  const digest = await crypto.subtle.digest('SHA-256', content)
  return { ok: true, mimeType, sizeBytes: content.byteLength, sha256: toHex(digest), content }
}
