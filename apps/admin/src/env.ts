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

const environmentSchema = z.object({
  ADMIN_SITE_URL: originSchema('ADMIN_SITE_URL'),
  SUPABASE_URL: originSchema('SUPABASE_URL'),
  SUPABASE_PUBLISHABLE_KEY: z
    .string({ error: 'SUPABASE_PUBLISHABLE_KEY is required' })
    .min(1, { error: 'SUPABASE_PUBLISHABLE_KEY is required' }),
})

export interface AdminEnvironment {
  /** The admin app's origin, without a trailing slash. */
  readonly siteUrl: string
  readonly supabaseUrl: string
  /** The publishable (anon) key. Used on this server only; RLS decides what it can reach. */
  readonly publishableKey: string
  readonly isHttps: boolean
}

export function parseEnvironment(
  source: Readonly<Record<string, string | undefined>>,
): AdminEnvironment {
  const result = environmentSchema.safeParse(source)
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ')
    throw new Error(`Invalid environment for apps/admin: ${problems}. See apps/admin/.env.example.`)
  }
  return {
    siteUrl: result.data.ADMIN_SITE_URL.origin,
    supabaseUrl: result.data.SUPABASE_URL.origin,
    publishableKey: result.data.SUPABASE_PUBLISHABLE_KEY,
    isHttps: result.data.ADMIN_SITE_URL.protocol === 'https:',
  }
}

/** Reads and validates the process environment at run time; fails fast with a clear message. */
export function getEnvironment(): AdminEnvironment {
  return parseEnvironment({
    ADMIN_SITE_URL: process.env.ADMIN_SITE_URL,
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
  })
}
