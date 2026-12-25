import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { MAX_DOCUMENT_BYTES, checkUpload, sniffDocumentType } from './upload.ts'

const bytes = (...values: number[]) => new Uint8Array(values)
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0)
const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0x10)
const PDF = new TextEncoder().encode('%PDF-1.7\n%âãÏÓ\n')
const WINDOWS_EXE = bytes(0x4d, 0x5a, 0x90, 0, 3, 0)

function file(content: Uint8Array, name: string, type: string): File {
  return new File([new Uint8Array(content)], name, { type })
}

describe('sniffDocumentType', () => {
  it.each([
    [PNG, 'image/png'],
    [JPEG, 'image/jpeg'],
    [PDF, 'application/pdf'],
  ])('recognises %j by its first bytes', (content, mime) => {
    expect(sniffDocumentType(content)).toBe(mime)
  })

  it.each([
    ['a Windows program', WINDOWS_EXE],
    ['an ELF program', bytes(0x7f, 0x45, 0x4c, 0x46)],
    ['HTML', new TextEncoder().encode('<html><script>')],
    ['a truncated PNG signature', PNG.slice(0, 4)],
    ['nothing', new Uint8Array()],
  ])('refuses %s', (_label, content) => {
    expect(sniffDocumentType(content)).toBeNull()
  })
})

describe('checkUpload', () => {
  it('accepts a PDF and reports its real type, size and SHA-256', async () => {
    const result = await checkUpload(file(PDF, 'id.pdf', 'application/pdf'))
    expect(result).toEqual({
      ok: true,
      mimeType: 'application/pdf',
      sizeBytes: PDF.byteLength,
      sha256: createHash('sha256').update(PDF).digest('hex'),
      content: PDF,
    })
  })

  it('goes by the content, not the declared type or the name', async () => {
    const result = await checkUpload(file(PNG, 'scan.pdf', 'application/pdf'))
    expect(result).toMatchObject({ ok: true, mimeType: 'image/png' })
  })

  it('refuses a program renamed to .pdf', async () => {
    expect(await checkUpload(file(WINDOWS_EXE, 'id.pdf', 'application/pdf'))).toEqual({
      ok: false,
      reason: 'type',
    })
  })

  it('refuses an empty file', async () => {
    expect(await checkUpload(file(new Uint8Array(), 'id.pdf', 'application/pdf'))).toEqual({
      ok: false,
      reason: 'empty',
    })
  })

  it('refuses a file over 5 MB without reading it', async () => {
    const big = file(new Uint8Array(MAX_DOCUMENT_BYTES + 1), 'big.pdf', 'application/pdf')
    expect(await checkUpload(big)).toEqual({ ok: false, reason: 'tooLarge' })
  })

  it('accepts a file of exactly 5 MB', async () => {
    const content = new Uint8Array(MAX_DOCUMENT_BYTES)
    content.set(PDF)
    expect(await checkUpload(file(content, 'max.pdf', 'application/pdf'))).toMatchObject({
      ok: true,
    })
  })

  it('refuses something that is not a file', async () => {
    expect(await checkUpload('not a file')).toEqual({ ok: false, reason: 'missing' })
    expect(await checkUpload(null)).toEqual({ ok: false, reason: 'missing' })
  })
})
