import { z } from 'zod'

const SITE_URL_MESSAGE =
  'NEXT_PUBLIC_SITE_URL must be an http(s) origin, for example http://localhost:3000'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]', '0.0.0.0'])
const isLocalHost = (hostname: string): boolean =>
  LOCAL_HOSTS.has(hostname) || hostname.endsWith('.localhost')

const environmentSchema = z
  .object({
    NEXT_PUBLIC_SITE_URL: z
      .url({ protocol: /^https?$/, error: SITE_URL_MESSAGE })
      .transform((value) => new URL(value))
      .refine(
        (url) => url.pathname === '/' && !url.search && !url.hash && !url.username && !url.password,
        { error: `${SITE_URL_MESSAGE}, with no path, query, fragment or credentials` },
      ),
    SITE_INDEXABLE: z
      .enum(['true', 'false'], { error: 'SITE_INDEXABLE must be "true" or "false"' })
      .default('false'),
  })
  .refine(
    (env) =>
      env.SITE_INDEXABLE === 'false' ||
      (env.NEXT_PUBLIC_SITE_URL.protocol === 'https:' &&
        !isLocalHost(env.NEXT_PUBLIC_SITE_URL.hostname)),
    {
      error: 'SITE_INDEXABLE=true requires a public https NEXT_PUBLIC_SITE_URL',
      path: ['SITE_INDEXABLE'],
    },
  )

export interface Environment {
  /** Origin without a trailing slash, for example https://example.org. */
  readonly siteUrl: string
  /** Whether search engines may index the site. False until the society's details are confirmed. */
  readonly isIndexable: boolean
}

export function parseEnvironment(
  source: Readonly<Record<string, string | undefined>>,
): Environment {
  const result = environmentSchema.safeParse(source)
  if (!result.success) {
    const problems = result.error.issues.map((issue) => issue.message).join('; ')
    throw new Error(`Invalid environment for apps/web: ${problems}. See apps/web/.env.example.`)
  }
  return {
    siteUrl: result.data.NEXT_PUBLIC_SITE_URL.origin,
    isIndexable: result.data.SITE_INDEXABLE === 'true',
  }
}

/** Reads and validates the process environment; fails fast with a clear message. */
export function getEnvironment(): Environment {
  return parseEnvironment({
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    SITE_INDEXABLE: process.env.SITE_INDEXABLE,
  })
}
