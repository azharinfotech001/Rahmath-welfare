import type { Database } from '@rahmath/shared/database'
import type { StaffRole } from '@rahmath/shared/validation'

/**
 * Which membership controls a staff member sees, and how documents are sent. The database
 * functions check every action again (docs/security/role-matrix.md); hiding a control here is
 * for clarity, not protection.
 */

type Enums = Database['public']['Enums']
export type ApplicationStatus = Enums['application_status']
export type DocumentKind = Enums['document_kind']
export type DocumentStatus = Enums['document_status']
export type MembershipStatus = Enums['membership_status']

export interface Viewer {
  readonly userId: string
  readonly roles: readonly StaffRole[]
}

/** May read applications, members and history (the staff read policies). */
const READ_ROLES: readonly StaffRole[] = [
  'super_admin',
  'society_admin',
  'membership_officer',
  'auditor',
]
/** May review applications (private.require_membership_officer). */
const REVIEW_ROLES: readonly StaffRole[] = ['membership_officer']
/** May suspend or reinstate (public.set_membership_status). */
const MEMBER_STATUS_ROLES: readonly StaffRole[] = ['membership_officer', 'society_admin']

const holdsAny = (viewer: Viewer | null, roles: readonly StaffRole[]): boolean =>
  viewer !== null && viewer.roles.some((role) => roles.includes(role))

export const canReadMembership = (viewer: Viewer | null): boolean => holdsAny(viewer, READ_ROLES)

export type QueueFilter = 'open' | 'decided' | 'all'

/** Drafts are never listed: the applicant has not sent them. */
export const QUEUE_STATUSES: Readonly<Record<QueueFilter, readonly ApplicationStatus[]>> = {
  open: ['submitted', 'under_review', 'info_required'],
  decided: ['approved', 'rejected', 'withdrawn'],
  all: ['submitted', 'under_review', 'info_required', 'approved', 'rejected', 'withdrawn'],
}

export function parseQueueFilter(value: string | undefined): QueueFilter {
  return value === 'decided' || value === 'all' ? value : 'open'
}

export interface ApplicationFacts {
  readonly applicantId: string
  readonly status: ApplicationStatus
  readonly documents: readonly { readonly kind: DocumentKind; readonly status: DocumentStatus }[]
}

export interface ApplicationActions {
  readonly isOwnApplication: boolean
  readonly canStartReview: boolean
  readonly canRequestInfo: boolean
  readonly canReviewDocuments: boolean
  readonly canApprove: boolean
  /** Why approval is not offered yet, while the application is with an officer. */
  readonly approvalBlocker: 'identity' | 'pending' | null
  readonly canReject: boolean
}

const WITH_OFFICER: readonly ApplicationStatus[] = ['submitted', 'under_review']
const REJECTABLE: readonly ApplicationStatus[] = ['submitted', 'under_review', 'info_required']

function approvalBlocker(facts: ApplicationFacts): ApplicationActions['approvalBlocker'] {
  const hasVerifiedIdentity = facts.documents.some(
    (document) => document.kind === 'identity_proof' && document.status === 'verified',
  )
  if (!hasVerifiedIdentity) {
    return 'identity'
  }
  return facts.documents.some((document) => document.status === 'pending') ? 'pending' : null
}

/** Mirrors public.start_membership_review() and the other review functions. */
export function applicationActions(
  viewer: Viewer | null,
  facts: ApplicationFacts,
): ApplicationActions {
  const isOwnApplication = viewer !== null && viewer.userId === facts.applicantId
  const isReviewer = holdsAny(viewer, REVIEW_ROLES) && !isOwnApplication
  const isWithOfficer = isReviewer && WITH_OFFICER.includes(facts.status)
  const blocker = isWithOfficer ? approvalBlocker(facts) : null
  return {
    isOwnApplication,
    canStartReview: isReviewer && facts.status === 'submitted',
    canRequestInfo: isWithOfficer,
    canReviewDocuments: isWithOfficer,
    canApprove: isWithOfficer && blocker === null,
    approvalBlocker: blocker,
    canReject: isReviewer && REJECTABLE.includes(facts.status),
  }
}

/** The status change offered for a member, mirroring public.set_membership_status(). */
export function memberActions(
  viewer: Viewer | null,
  member: { readonly userId: string; readonly status: MembershipStatus | null },
): 'suspend' | 'reinstate' | null {
  if (!holdsAny(viewer, MEMBER_STATUS_ROLES) || viewer?.userId === member.userId) {
    return null
  }
  if (member.status === 'active') {
    return 'suspend'
  }
  return member.status === 'suspended' ? 'reinstate' : null
}

const DOCUMENT_EXTENSIONS = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
} as const

export type DocumentMimeType = keyof typeof DOCUMENT_EXTENSIONS

export const isDocumentMimeType = (value: string): value is DocumentMimeType =>
  Object.hasOwn(DOCUMENT_EXTENSIONS, value)

/**
 * Headers for a member document opened by staff: shown in the browser, never cached, never
 * sniffed as another type, never framed. An image is also sandboxed; a PDF is not, because the
 * browser's PDF viewer will not run in a sandboxed document.
 */
export function documentResponseHeaders(mimeType: DocumentMimeType): Record<string, string> {
  const policy =
    mimeType === 'application/pdf'
      ? "default-src 'none'; frame-ancestors 'none'"
      : "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; sandbox"
  return {
    'Content-Type': mimeType,
    'Content-Disposition': `inline; filename="document.${DOCUMENT_EXTENSIONS[mimeType]}"`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Frame-Options': 'DENY',
    'Content-Security-Policy': policy,
  }
}

/**
 * Decisions that take their own form off the page (the application or membership moves on), so
 * the action reloads the page with `?outcome=` and the page says what happened. Only these
 * values are ever shown, and only while the record is still where the decision put it, so a
 * reload or a shared link later does not report a decision that has since been overtaken.
 */
export const APPLICATION_OUTCOMES = {
  reviewStarted: 'under_review',
  infoRequested: 'info_required',
  approved: 'approved',
  rejected: 'rejected',
} as const satisfies Readonly<Record<string, ApplicationStatus>>
export type ApplicationOutcome = keyof typeof APPLICATION_OUTCOMES

export const MEMBER_OUTCOMES = {
  suspended: 'suspended',
  reinstated: 'active',
} as const satisfies Readonly<Record<string, MembershipStatus>>
export type MemberOutcome = keyof typeof MEMBER_OUTCOMES

function pick<K extends string>(
  outcomes: Readonly<Record<K, string>>,
  value: string | undefined,
  status: string | null,
): K | null {
  const key = (Object.keys(outcomes) as K[]).find((candidate) => candidate === value)
  return key !== undefined && outcomes[key] === status ? key : null
}

export function applicationOutcome(
  value: string | undefined,
  status: ApplicationStatus,
): ApplicationOutcome | null {
  return pick(APPLICATION_OUTCOMES, value, status)
}

export function memberOutcome(
  value: string | undefined,
  status: MembershipStatus | null,
): MemberOutcome | null {
  return pick(MEMBER_OUTCOMES, value, status)
}
