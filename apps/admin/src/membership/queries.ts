import 'server-only'
import type { AdminSupabase } from '../supabase/server.ts'
import {
  QUEUE_STATUSES,
  type ApplicationStatus,
  type DocumentKind,
  type DocumentStatus,
  type MembershipStatus,
  type QueueFilter,
} from './rules.ts'

/**
 * Reads for the membership pages, as the signed-in staff member: RLS decides what comes back.
 * A failure throws, so the page shows its error state; Next.js logs the cause on the server.
 */

export const MAX_QUEUE_ROWS = 200
export const MAX_MEMBER_ROWS = 500
const MAX_EVENT_ROWS = 100
const MAX_DOCUMENT_ROWS = 50

export interface Listing<T> {
  readonly items: readonly T[]
  /** True when there were more rows than the page shows. */
  readonly isTruncated: boolean
}

export interface QueueEntry {
  readonly id: string
  readonly reference: string | null
  readonly fullName: string
  readonly district: string | null
  readonly status: ApplicationStatus
  readonly submittedAt: string | null
}

export interface ApplicationDocument {
  readonly id: string
  readonly kind: DocumentKind
  readonly mimeType: string
  readonly sizeBytes: number
  readonly status: DocumentStatus
  readonly reviewNote: string | null
  readonly uploadedAt: string | null
  readonly reviewedAt: string | null
  readonly reviewerName: string | null
}

export interface HistoryEntry {
  readonly id: number
  readonly event: string
  readonly reason: string | null
  readonly occurredAt: string
  readonly actorName: string | null
}

export interface ApplicationDetail {
  readonly id: string
  readonly applicantId: string
  readonly reference: string | null
  readonly status: ApplicationStatus
  readonly fullName: string
  readonly dateOfBirth: string | null
  readonly addressLine: string | null
  readonly district: string | null
  readonly pinCode: string | null
  readonly occupation: string | null
  readonly email: string | null
  readonly mobileNumber: string | null
  readonly submittedAt: string | null
  readonly decisionReason: string | null
  readonly memberId: string | null
  readonly memberNo: string | null
  readonly documents: readonly ApplicationDocument[]
  readonly history: readonly HistoryEntry[]
}

export interface MemberEntry {
  readonly id: string
  readonly memberNo: string
  readonly fullName: string
  readonly district: string | null
  readonly status: MembershipStatus | null
  readonly startedOn: string | null
}

export interface MemberDetail extends MemberEntry {
  readonly userId: string
  readonly statusReason: string | null
  readonly applicationId: string | null
  readonly history: readonly HistoryEntry[]
}

function failed(what: string, cause: unknown): Error {
  return new Error(`Could not load ${what}`, { cause })
}

/** Staff names for the given user ids (at most 200); people without a staff profile are left out. */
async function staffNames(
  supabase: AdminSupabase,
  ids: readonly (string | null)[],
): Promise<ReadonlyMap<string, string>> {
  const people = [...new Set(ids.filter((id): id is string => id !== null))]
  if (people.length === 0) {
    return new Map()
  }
  // Officers cannot read colleagues' staff profiles; this lookup gives them names only.
  const { data, error } = await supabase.rpc('staff_names', { user_ids: people })
  if (error) {
    throw failed('staff names', error)
  }
  return new Map(data.map((row) => [row.user_id, row.full_name]))
}

export async function loadApplicationQueue(
  supabase: AdminSupabase,
  filter: QueueFilter,
): Promise<Listing<QueueEntry>> {
  const { data, error } = await supabase
    .from('membership_applications')
    .select('id, reference, full_name, district, status, submitted_at')
    .in('status', [...QUEUE_STATUSES[filter]])
    // The open queue is worked oldest first; decided applications are looked up newest first.
    .order('submitted_at', { ascending: filter === 'open', nullsFirst: false })
    .order('id')
    .limit(MAX_QUEUE_ROWS + 1)
  if (error) {
    throw failed('the application queue', error)
  }
  return {
    items: data.slice(0, MAX_QUEUE_ROWS).map((row) => ({
      id: row.id,
      reference: row.reference,
      fullName: row.full_name,
      district: row.district,
      status: row.status,
      submittedAt: row.submitted_at,
    })),
    isTruncated: data.length > MAX_QUEUE_ROWS,
  }
}

/** One sent application with its documents and history, or null when the viewer cannot read it. */
export async function loadApplicationDetail(
  supabase: AdminSupabase,
  applicationId: string,
): Promise<ApplicationDetail | null> {
  const [application, documents, events] = await Promise.all([
    supabase
      .from('membership_applications')
      .select(
        'id, applicant_id, reference, status, full_name, date_of_birth, address_line, district, pin_code, occupation, email, mobile_number, submitted_at, decision_reason, member_id, member:members!membership_applications_member_id_applicant_id_fkey(member_no)',
      )
      .eq('id', applicationId)
      .neq('status', 'draft')
      .maybeSingle(),
    supabase
      .from('member_documents')
      .select(
        'id, kind, mime_type, size_bytes, status, review_note, uploaded_at, reviewed_at, reviewed_by',
      )
      .eq('application_id', applicationId)
      .order('created_at')
      .order('id')
      .limit(MAX_DOCUMENT_ROWS),
    supabase
      .from('membership_events')
      .select('id, event, reason, occurred_at, actor_id')
      .eq('application_id', applicationId)
      .order('id', { ascending: false })
      .limit(MAX_EVENT_ROWS),
  ])
  if (application.error || documents.error || events.error) {
    throw failed('the application', application.error ?? documents.error ?? events.error)
  }
  const row = application.data
  if (!row) {
    return null
  }
  const names = await staffNames(supabase, [
    ...documents.data.map((document) => document.reviewed_by),
    ...events.data.map((event) => event.actor_id),
  ])
  return {
    id: row.id,
    applicantId: row.applicant_id,
    reference: row.reference,
    status: row.status,
    fullName: row.full_name,
    dateOfBirth: row.date_of_birth,
    addressLine: row.address_line,
    district: row.district,
    pinCode: row.pin_code,
    occupation: row.occupation,
    email: row.email,
    mobileNumber: row.mobile_number,
    submittedAt: row.submitted_at,
    decisionReason: row.decision_reason,
    memberId: row.member_id,
    memberNo: row.member?.member_no ?? null,
    documents: documents.data.map((document) => ({
      id: document.id,
      kind: document.kind,
      mimeType: document.mime_type,
      sizeBytes: document.size_bytes,
      status: document.status,
      reviewNote: document.review_note,
      uploadedAt: document.uploaded_at,
      reviewedAt: document.reviewed_at,
      reviewerName: document.reviewed_by ? (names.get(document.reviewed_by) ?? null) : null,
    })),
    history: events.data.map((event) => toHistory(event, names)),
  }
}

function toHistory(
  event: {
    id: number
    event: string
    reason: string | null
    occurred_at: string
    actor_id: string
  },
  names: ReadonlyMap<string, string>,
): HistoryEntry {
  return {
    id: event.id,
    event: event.event,
    reason: event.reason,
    occurredAt: event.occurred_at,
    actorName: names.get(event.actor_id) ?? null,
  }
}

type MembershipRow = {
  id: string
  status: MembershipStatus
  started_on: string
  status_reason: string | null
  application_id: string | null
}

/** The membership that has not ended, if any (one at most: memberships_one_current). */
const currentOf = (rows: readonly MembershipRow[]): MembershipRow | null =>
  rows.find((row) => row.status !== 'exited') ?? null

export async function loadMembers(supabase: AdminSupabase): Promise<Listing<MemberEntry>> {
  const { data, error } = await supabase
    .from('members')
    .select(
      'id, member_no, full_name, district, memberships(id, status, started_on, status_reason, application_id)',
    )
    .order('member_no')
    .limit(MAX_MEMBER_ROWS + 1)
  if (error) {
    throw failed('the member list', error)
  }
  return {
    items: data.slice(0, MAX_MEMBER_ROWS).map((row) => {
      const current = currentOf(row.memberships)
      return {
        id: row.id,
        memberNo: row.member_no,
        fullName: row.full_name,
        district: row.district,
        status: current?.status ?? null,
        startedOn: current?.started_on ?? null,
      }
    }),
    isTruncated: data.length > MAX_MEMBER_ROWS,
  }
}

export async function loadMemberDetail(
  supabase: AdminSupabase,
  memberId: string,
): Promise<MemberDetail | null> {
  const { data, error } = await supabase
    .from('members')
    .select(
      'id, user_id, member_no, full_name, district, memberships(id, status, started_on, status_reason, application_id)',
    )
    .eq('id', memberId)
    .maybeSingle()
  if (error) {
    throw failed('the member', error)
  }
  if (!data) {
    return null
  }
  const current = currentOf(data.memberships)
  const membershipIds = data.memberships.map((membership) => membership.id)
  const events =
    membershipIds.length === 0
      ? { data: [], error: null }
      : await supabase
          .from('membership_events')
          .select('id, event, reason, occurred_at, actor_id')
          .in('membership_id', membershipIds)
          .order('id', { ascending: false })
          .limit(MAX_EVENT_ROWS)
  if (events.error) {
    throw failed('the member history', events.error)
  }
  const names = await staffNames(
    supabase,
    events.data.map((event) => event.actor_id),
  )
  return {
    id: data.id,
    userId: data.user_id,
    memberNo: data.member_no,
    fullName: data.full_name,
    district: data.district,
    status: current?.status ?? null,
    startedOn: current?.started_on ?? null,
    statusReason: current?.status_reason ?? null,
    applicationId: current?.application_id ?? null,
    history: events.data.map((event) => toHistory(event, names)),
  }
}
