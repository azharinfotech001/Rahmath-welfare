import { createHmac } from 'node:crypto'

/**
 * RFC 6238 time-based codes, so the tests can act as a staff member's authenticator app.
 * Test-only: the app itself never computes codes; Supabase Auth verifies them.
 */
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const STEP_SECONDS = 30
const SAFETY_SECONDS = 4

export function base32Decode(input: string): Buffer {
  const clean = input.replace(/[\s=]/g, '').toUpperCase()
  let bits = ''
  for (const character of clean) {
    const value = BASE32_ALPHABET.indexOf(character)
    if (value < 0) {
      throw new Error(`Not a base32 character: ${character}`)
    }
    bits += value.toString(2).padStart(5, '0')
  }
  const bytes = bits.match(/.{8}/g) ?? []
  return Buffer.from(bytes.map((byte) => Number.parseInt(byte, 2)))
}

export function totp(secret: string, atMs: number = Date.now(), digits = 6): string {
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(atMs / 1000 / STEP_SECONDS)))
  const digest = createHmac('sha1', base32Decode(secret)).update(counter).digest()
  const offset = (digest.at(-1) ?? 0) & 0xf
  const code = (digest.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits
  return code.toString().padStart(digits, '0')
}

/** A code with at least a few seconds left in its window, so it cannot expire in flight. */
export async function freshTotp(secret: string): Promise<string> {
  const secondsLeft = STEP_SECONDS - ((Date.now() / 1000) % STEP_SECONDS)
  if (secondsLeft < SAFETY_SECONDS) {
    await new Promise((resolve) => setTimeout(resolve, (secondsLeft + 1) * 1000))
  }
  return totp(secret)
}
