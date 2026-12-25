import { createClient } from '@supabase/supabase-js'
import { DEMO } from './support/accounts.ts'
import { localStack } from './support/stack.ts'

/**
 * Each run starts with the demo staff having no authenticator, so the journeys can enrol one.
 * Uses the local stack's service-role key, in this test process only.
 */
export default async function globalSetup(): Promise<void> {
  const stack = localStack()
  const admin = createClient(stack.apiUrl, stack.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const listed = await admin.auth.admin.listUsers({ perPage: 1000 })
  if (listed.error) {
    throw listed.error
  }
  for (const account of Object.values(DEMO)) {
    const user = listed.data.users.find((candidate) => candidate.email === account.email)
    if (!user) {
      throw new Error(`Demo account ${account.email} is missing; run pnpm db:reset`)
    }
    const factors = await admin.auth.admin.mfa.listFactors({ userId: user.id })
    if (factors.error) {
      throw factors.error
    }
    for (const factor of factors.data.factors) {
      const removed = await admin.auth.admin.mfa.deleteFactor({ id: factor.id, userId: user.id })
      if (removed.error) {
        throw removed.error
      }
    }
  }
}
