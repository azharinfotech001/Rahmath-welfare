import { z } from 'zod'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])
const isLocalHost = (hostname: string): boolean =>
  LOCAL_HOSTS.has(hostname) || hostname.endsWith('.localhost')

/** An origin with no path; plain http only on this machine. */
const originSchema = (name: string) =>
  z
    .url({ protocol: /^https?$/, error: `${name} must be an http(s) origin` })
    .transform((value) => new URL(value))
    .refine(
      (url) => url.pathname === '/' && !url.search && !url.hash && !url.username && !url.password,
      { error: `${name} must be an origin, with no path, query, fragment or credentials` },
    )
    .refine((url) => url.protocol === 'https:' || isLocalHost(url.hostname), {
      error: `${name} must use https unless it is on this machine`,
    })

const flagSchema = z
  .enum(['true', 'false', ''], { error: 'MEMBER_PORTAL_ENABLED must be "true" or "false"' })
  .optional()

const KEY_REQUIRED = 'SUPABASE_PUBLISHABLE_KEY is required'

const enabledSchema = z.object({
  NEXT_PUBLIC_SITE_URL: originSchema('NEXT_PUBLIC_SITE_URL'),
  SUPABASE_URL: originSchema('SUPABASE_URL'),
  SUPABASE_PUBLISHABLE_KEY: z
    .string({ error: KEY_REQUIRED })
    .min(1, { error: KEY_REQUIRED })
    // Secret keys bypass RLS; the portal only ever acts as the signed-in member.
    .refine((key) => !key.startsWith('sb_secret_'), {
      error: 'SUPABASE_PUBLISHABLE_KEY must be the publishable key, never a secret key',
    }),
})

export type PortalEnvironment =
  | { readonly enabled: false }
  | {
      readonly enabled: true
      /** The website's origin, without a trailing slash: the QR code points here. */
      readonly siteUrl: string
      readonly supabaseUrl: string
      /** The publishable key: used on this server only; RLS decides what it can reach. */
      readonly publishableKey: string
      readonly isHttps: boolean
    }

/**
 * The member portal's settings. It is off unless MEMBER_PORTAL_ENABLED is "true": consent text
 * awaits legal review (L7) and no SMS provider is chosen yet (V2), so the public site must
 * keep working without any of this (ADR-0009).
 */
export function parsePortalEnvironment(
  source: Readonly<Record<string, string | undefined>>,
): PortalEnvironment {
  const flag = flagSchema.safeParse(source.MEMBER_PORTAL_ENABLED)
  if (!flag.success) {
    throw new Error(`Invalid environment for apps/web: ${flag.error.issues[0]?.message}.`)
  }
  if (flag.data !== 'true') {
    return { enabled: false }
  }
  const result = enabledSchema.safeParse(source)
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new Error(
      `Invalid environment for the member portal: ${problems}. See apps/web/.env.example.`,
    )
  }
  return {
    enabled: true,
    siteUrl: result.data.NEXT_PUBLIC_SITE_URL.origin,
    supabaseUrl: result.data.SUPABASE_URL.origin,
    publishableKey: result.data.SUPABASE_PUBLISHABLE_KEY,
    isHttps: result.data.NEXT_PUBLIC_SITE_URL.protocol === 'https:',
  }
}

/** Reads the portal settings from the process environment at run time. */
export function getPortalEnvironment(): PortalEnvironment {
  return parsePortalEnvironment({
    MEMBER_PORTAL_ENABLED: process.env.MEMBER_PORTAL_ENABLED,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
  })
}
