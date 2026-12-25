import 'server-only'
import { createHmac } from 'node:crypto'
import { isIPv4, isIPv6 } from 'node:net'
import { headers } from 'next/headers'
import { logServerError } from './log.ts'
import { createServiceClient } from './service.ts'

/** The steps public.allow_portal_action() counts (threat model T29). */
export type PortalAction = 'send_code' | 'check_code' | 'upload' | 'save'

export type LimitOutcome = 'allowed' | 'limited' | 'unavailable'

/** What the member is told when a step is not allowed. */
export const LIMIT_MESSAGE_KEYS: Readonly<Record<Exclude<LimitOutcome, 'allowed'>, string>> = {
  limited: 'portal.errors.rateLimited',
  unavailable: 'portal.errors.unexpected',
}

const MIN_SECRET_LENGTH = 32
const IPV6_GROUPS = 8
/** IPv6 clients are counted by network: one home or phone usually holds a whole /64. */
const IPV6_NETWORK_GROUPS = 4
const MAPPED_IPV4 = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/

/** Read only here: the key of the counters' hashes. Server-only, never NEXT_PUBLIC_. */
function getRateLimitSecret(): string {
  const secret = process.env.RATE_LIMIT_SECRET ?? ''
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `RATE_LIMIT_SECRET of at least ${MIN_SECRET_LENGTH} characters is required by the member portal. See apps/web/.env.example.`,
    )
  }
  return secret
}

/**
 * HMAC-SHA256 in hex, keyed with a server secret: what the counters are keyed by. A plain hash
 * of a ten-digit number could be reversed by trying every number; without the secret it cannot.
 */
export function hashKey(value: string): string {
  return createHmac('sha256', getRateLimitSecret()).update(value).digest('hex')
}

/** The first four groups of an IPv6 address, written out, or null if it is not one. */
function ipv6Network(address: string): string | null {
  if (!isIPv6(address)) {
    return null
  }
  const [head = '', tail] = address.split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const zeros =
    tail === undefined ? [] : Array<string>(IPV6_GROUPS - left.length - right.length).fill('0')
  const groups = [...left, ...zeros, ...right].map((group) => parseInt(group, 16).toString(16))
  return `${groups.slice(0, IPV6_NETWORK_GROUPS).join(':')}::/64`
}

/**
 * Who is asking: the first address in x-forwarded-for, which the host sets; IPv6 by its /64.
 * Behind anything else it can be forged, which spreads one person's attempts over more client
 * counters; the per-number and per-member counters still hold (threat model T29, launch list).
 */
export function clientAddress(forwardedFor: string | null): string {
  const first = forwardedFor?.split(',')[0]?.trim().toLowerCase()
  if (!first) {
    return 'unknown'
  }
  const mapped = MAPPED_IPV4.exec(first)?.[1]
  if (mapped && isIPv4(mapped)) {
    return mapped
  }
  return ipv6Network(first) ?? first
}

/** The hashed address of the client making this request. */
export async function requestClientKey(): Promise<string> {
  return hashKey(clientAddress((await headers()).get('x-forwarded-for')))
}

/**
 * Counts one attempt at `action` by `subject` (a phone number or user id) from this client.
 * A failed check is "unavailable", never "allowed": the step does not go ahead unchecked.
 */
export async function allowPortalAction(
  action: PortalAction,
  subject: string,
): Promise<LimitOutcome> {
  try {
    const keys = { subject_key: hashKey(subject), client_key: await requestClientKey() }
    const { data, error } = await createServiceClient().rpc('allow_portal_action', {
      action,
      ...keys,
    })
    if (error) {
      logServerError('check portal limit', error, { action })
      return 'unavailable'
    }
    return data === true ? 'allowed' : 'limited'
  } catch (error) {
    logServerError('check portal limit', error, { action })
    return 'unavailable'
  }
}
