import { DIRECTLY_GRANTABLE_ROLES, STAFF_ROLES, type StaffRole } from '@rahmath/shared/validation'

/**
 * Shapes database rows for the staff pages and decides which controls to show. The database
 * functions check every change again (role matrix: docs/security/role-matrix.md); hiding a
 * control here is for clarity, not protection.
 */

export interface ProfileRow {
  readonly user_id: string
  readonly full_name: string
  readonly designation: string | null
  readonly is_active: boolean
  readonly created_at: string
}

export interface RoleRow {
  readonly user_id: string
  readonly role: StaffRole
  readonly granted_at: string
}

export interface HeldRole {
  readonly role: StaffRole
  readonly grantedAt: string
}

export interface StaffMember {
  readonly userId: string
  readonly fullName: string
  readonly designation: string | null
  readonly isActive: boolean
  readonly createdAt: string
  readonly roles: readonly HeldRole[]
}

export interface Viewer {
  readonly userId: string
  readonly roles: readonly StaffRole[]
}

const roleOrder = (role: StaffRole): number => STAFF_ROLES.indexOf(role)

/** Profiles in the order given, each with its current roles in the standard role order. */
export function buildStaffDirectory(
  profiles: readonly ProfileRow[],
  roles: readonly RoleRow[],
): StaffMember[] {
  const rolesByUser = new Map<string, readonly RoleRow[]>()
  for (const row of roles) {
    rolesByUser.set(row.user_id, [...(rolesByUser.get(row.user_id) ?? []), row])
  }
  return profiles.map((profile) => ({
    userId: profile.user_id,
    fullName: profile.full_name,
    designation: profile.designation,
    isActive: profile.is_active,
    createdAt: profile.created_at,
    roles: [...(rolesByUser.get(profile.user_id) ?? [])]
      .sort((first, second) => roleOrder(first.role) - roleOrder(second.role))
      .map((row) => ({ role: row.role, grantedAt: row.granted_at })),
  }))
}

export interface StaffActions {
  readonly canManage: boolean
  /** Roles that can be granted directly: never super admin, which needs two people. */
  readonly grantable: readonly StaffRole[]
  readonly revocable: readonly HeldRole[]
  readonly statusChange: 'deactivate' | 'reactivate' | null
  readonly superAdminChange: 'grant' | 'revoke' | null
}

const NO_ACTIONS: StaffActions = {
  canManage: false,
  grantable: [],
  revocable: [],
  statusChange: null,
  superAdminChange: null,
}

/** What the viewer may change on a staff record: only a super admin, never on their own record. */
export function availableActions(viewer: Viewer, member: StaffMember): StaffActions {
  if (!viewer.roles.includes('super_admin') || viewer.userId === member.userId) {
    return NO_ACTIONS
  }
  const held = new Set(member.roles.map((item) => item.role))
  if (!member.isActive) {
    return { ...NO_ACTIONS, canManage: true, statusChange: 'reactivate' }
  }
  return {
    canManage: true,
    grantable: DIRECTLY_GRANTABLE_ROLES.filter((role) => !held.has(role)),
    revocable: member.roles.filter((item) => item.role !== 'super_admin'),
    statusChange: 'deactivate',
    superAdminChange: held.has('super_admin') ? 'revoke' : 'grant',
  }
}

export interface RequestRow {
  readonly id: string
  readonly target_user: string
  readonly change: 'grant' | 'revoke'
  readonly reason: string
  readonly requested_at: string
  readonly requested_by: string
  readonly status: 'pending' | 'approved' | 'rejected'
  readonly decided_at: string | null
  readonly decided_by: string | null
  readonly decision_reason: string | null
}

export interface RequestView {
  readonly id: string
  readonly change: 'grant' | 'revoke'
  readonly reason: string
  readonly status: 'pending' | 'approved' | 'rejected'
  readonly targetUser: string
  readonly requestedBy: string
  readonly requestedAt: string
  readonly decidedAt: string | null
  readonly decisionReason: string | null
  /** Null when the person has no staff profile the viewer can read. */
  readonly targetName: string | null
  readonly requesterName: string | null
  readonly deciderName: string | null
}

export interface RequestViews {
  readonly pending: readonly RequestView[]
  readonly decided: readonly RequestView[]
}

/** Requests in the order given, split into those waiting for a decision and those decided. */
export function buildRequestViews(
  requests: readonly RequestRow[],
  names: ReadonlyMap<string, string>,
): RequestViews {
  const nameOf = (userId: string | null): string | null =>
    userId === null ? null : (names.get(userId) ?? null)
  const views = requests.map((row): RequestView => ({
    id: row.id,
    change: row.change,
    reason: row.reason,
    status: row.status,
    targetUser: row.target_user,
    requestedBy: row.requested_by,
    requestedAt: row.requested_at,
    decidedAt: row.decided_at,
    decisionReason: row.decision_reason,
    targetName: nameOf(row.target_user),
    requesterName: nameOf(row.requested_by),
    deciderName: nameOf(row.decided_by),
  }))
  return {
    pending: views.filter((view) => view.status === 'pending'),
    decided: views.filter((view) => view.status !== 'pending'),
  }
}

/** A pending request is decided by a super admin who neither proposed it nor is its subject. */
export const canDecide = (viewer: Viewer, request: RequestView): boolean =>
  request.status === 'pending' &&
  viewer.roles.includes('super_admin') &&
  viewer.userId !== request.requestedBy &&
  viewer.userId !== request.targetUser
