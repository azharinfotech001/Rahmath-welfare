import 'server-only'
import type { Database } from '@rahmath/shared/database'
import type { Locale } from '@rahmath/shared/i18n'
import { redirect } from 'next/navigation'
import { ROUTES } from '../site/routes.ts'
import { logServerError } from './log.ts'
import { createClient, type MemberSupabase } from './supabase.ts'

type Tables = Database['public']['Tables']
export type Application = Tables['membership_applications']['Row']
export type MemberDocument = Tables['member_documents']['Row']
export type MembershipEvent = Pick<
  Tables['membership_events']['Row'],
  'id' | 'event' | 'reason' | 'occurred_at'
>

export interface Membership {
  readonly memberNo: string
  readonly fullName: string
  readonly status: Database['public']['Enums']['membership_status']
  readonly statusReason: string | null
  readonly startedOn: string
}

export interface SignedInMember {
  readonly supabase: MemberSupabase
  readonly userId: string
}

/** Application statuses in which the applicant may still change details and documents. */
export const EDITABLE_STATUSES: ReadonlySet<Application['status']> = new Set([
  'draft',
  'info_required',
])

/** The signed-in member, or null. The token's signature is checked (getClaims). */
export async function findMember(): Promise<SignedInMember | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  if (error) {
    logServerError('portal session check', error)
    return null
  }
  const userId = data?.claims.sub
  return typeof userId === 'string' ? { supabase, userId } : null
}

/** The signed-in member, or a redirect to the login page in their language. */
export async function requireMember(locale: Locale): Promise<SignedInMember> {
  const member = await findMember()
  if (!member) {
    redirect(`/${locale}${ROUTES.login}`)
  }
  return member
}

/** A read that should never fail; if it does, the page's error boundary says so. */
function check<T>(context: string, result: { data: T; error: unknown }): T {
  if (result.error) {
    logServerError(context, result.error)
    throw new Error(`Could not load ${context}`)
  }
  return result.data
}

/** The member's latest application (RLS returns only their own). */
export async function loadApplication(member: SignedInMember): Promise<Application | null> {
  const result = await member.supabase
    .from('membership_applications')
    .select('*')
    .eq('applicant_id', member.userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  return check('application', result)
}

export async function loadDocuments(
  member: SignedInMember,
  applicationId: string,
): Promise<readonly MemberDocument[]> {
  const result = await member.supabase
    .from('member_documents')
    .select('*')
    .eq('application_id', applicationId)
    .order('created_at', { ascending: true })
  return check('documents', result) ?? []
}

/** The member's current membership, if their application was approved. */
export async function loadMembership(member: SignedInMember): Promise<Membership | null> {
  const result = await member.supabase
    .from('members')
    .select('member_no, full_name, memberships(status, status_reason, started_on)')
    .eq('user_id', member.userId)
    .neq('memberships.status', 'exited')
    .maybeSingle()
  const row = check('membership', result)
  const current = row?.memberships[0]
  if (!row || !current) {
    return null
  }
  return {
    memberNo: row.member_no,
    fullName: row.full_name,
    status: current.status,
    statusReason: current.status_reason,
    startedOn: current.started_on,
  }
}

/** What has happened to the member's applications and membership, newest first (RLS: own rows). */
export async function loadEvents(member: SignedInMember): Promise<readonly MembershipEvent[]> {
  const result = await member.supabase
    .from('membership_events')
    .select('id, event, reason, occurred_at')
    .order('occurred_at', { ascending: false })
    .limit(50)
  return check('history', result) ?? []
}
