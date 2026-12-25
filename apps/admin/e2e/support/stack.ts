import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'

/**
 * The local Supabase stack the tests run against (`pnpm db:start`, demo seed applied). Read once
 * from `supabase status` and kept in the environment, which Playwright's workers inherit.
 * The global setup deletes MFA factors with the service-role key, so anything that is not a
 * loopback address is refused outright.
 */
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]'])

const loopbackUrl = (name: string) =>
  z
    .url({ error: `${name} must be a URL` })
    .refine((value) => LOOPBACK_HOSTS.has(new URL(value).hostname), {
      error: `${name} must point at the local stack (127.0.0.1 or localhost)`,
    })

const stackSchema = z.object({
  apiUrl: loopbackUrl('API_URL'),
  publishableKey: z.string().min(1, { error: 'PUBLISHABLE_KEY is missing' }),
  serviceRoleKey: z.string().min(1, { error: 'SERVICE_ROLE_KEY is missing' }),
  mailpitUrl: loopbackUrl('MAILPIT_URL (is Mailpit running?)'),
})

export type LocalStack = z.infer<typeof stackSchema>

const REPO_ROOT = fileURLToPath(new URL('../../../../', import.meta.url))
const KEYS = {
  apiUrl: 'E2E_SUPABASE_URL',
  publishableKey: 'E2E_SUPABASE_PUBLISHABLE_KEY',
  serviceRoleKey: 'E2E_SUPABASE_SERVICE_ROLE_KEY',
  mailpitUrl: 'E2E_MAILPIT_URL',
} as const satisfies Record<keyof LocalStack, string>

const statusSchema = z
  .object({
    API_URL: z.string().optional(),
    PUBLISHABLE_KEY: z.string().optional(),
    SERVICE_ROLE_KEY: z.string().optional(),
    MAILPIT_URL: z.string().optional(),
  })
  .transform((status) => ({
    apiUrl: status.API_URL,
    publishableKey: status.PUBLISHABLE_KEY,
    serviceRoleKey: status.SERVICE_ROLE_KEY,
    mailpitUrl: status.MAILPIT_URL,
  }))

function readStatus(): unknown {
  try {
    const output = execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'json'], {
      cwd: REPO_ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    return statusSchema.parse(JSON.parse(output))
  } catch (cause) {
    throw new Error('The local Supabase stack is not running. Start it with `pnpm db:start`.', {
      cause,
    })
  }
}

export function localStack(): LocalStack {
  const fromEnvironment = {
    apiUrl: process.env[KEYS.apiUrl],
    publishableKey: process.env[KEYS.publishableKey],
    serviceRoleKey: process.env[KEYS.serviceRoleKey],
    mailpitUrl: process.env[KEYS.mailpitUrl],
  }
  const cached = Object.values(fromEnvironment).every(Boolean)
  const stack = stackSchema.parse(cached ? fromEnvironment : readStatus())
  if (!cached) {
    for (const [field, name] of Object.entries(KEYS)) {
      process.env[name] = stack[field as keyof LocalStack]
    }
  }
  return stack
}
