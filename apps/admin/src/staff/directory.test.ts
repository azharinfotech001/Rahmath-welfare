import { describe, expect, it } from 'vitest'
import {
  availableActions,
  buildRequestViews,
  buildStaffDirectory,
  canDecide,
  type RequestRow,
  type StaffMember,
} from './directory.ts'

const A = '00000000-0000-4000-8000-00000000000a'
const B = '00000000-0000-4000-8000-00000000000b'
const C = '00000000-0000-4000-8000-00000000000c'
const AT = '2026-12-24T10:00:00+00:00'

const profile = (userId: string, fullName: string, isActive = true) => ({
  user_id: userId,
  full_name: fullName,
  designation: null,
  is_active: isActive,
  created_at: AT,
})

describe('buildStaffDirectory', () => {
  it('keeps the profile order and attaches each person’s roles in the standard order', () => {
    const directory = buildStaffDirectory(
      [profile(A, 'Asha'), profile(B, 'Bilal')],
      [
        { user_id: A, role: 'auditor', granted_at: AT },
        { user_id: A, role: 'super_admin', granted_at: AT },
        { user_id: C, role: 'auditor', granted_at: AT },
      ],
    )
    expect(directory.map((member) => member.fullName)).toEqual(['Asha', 'Bilal'])
    expect(directory[0]?.roles.map((held) => held.role)).toEqual(['super_admin', 'auditor'])
    expect(directory[1]?.roles).toEqual([])
  })
})

const member = (overrides: Partial<StaffMember> = {}): StaffMember => ({
  userId: B,
  fullName: 'Bilal',
  designation: null,
  isActive: true,
  createdAt: AT,
  roles: [{ role: 'auditor', grantedAt: AT }],
  ...overrides,
})

const superAdmin = { userId: A, roles: ['super_admin'] as const }

describe('availableActions', () => {
  it('lets a super admin manage someone else', () => {
    const actions = availableActions(superAdmin, member())
    expect(actions.canManage).toBe(true)
    expect(actions.grantable).not.toContain('auditor')
    expect(actions.grantable).not.toContain('super_admin')
    expect(actions.grantable).toContain('loan_officer')
    expect(actions.revocable.map((held) => held.role)).toEqual(['auditor'])
    expect(actions.statusChange).toBe('deactivate')
    expect(actions.superAdminChange).toBe('grant')
  })

  it('never offers to remove super admin directly; that is a two-person request', () => {
    const actions = availableActions(
      superAdmin,
      member({ roles: [{ role: 'super_admin', grantedAt: AT }] }),
    )
    expect(actions.revocable).toEqual([])
    expect(actions.superAdminChange).toBe('revoke')
  })

  it('offers only reactivation for an inactive person', () => {
    const actions = availableActions(superAdmin, member({ isActive: false, roles: [] }))
    expect(actions.statusChange).toBe('reactivate')
    expect(actions.grantable).toEqual([])
    expect(actions.superAdminChange).toBeNull()
  })

  it('offers nothing on your own record', () => {
    const actions = availableActions(superAdmin, member({ userId: A }))
    expect(actions).toEqual({
      canManage: false,
      grantable: [],
      revocable: [],
      statusChange: null,
      superAdminChange: null,
    })
  })

  it('offers nothing to a society admin or auditor', () => {
    expect(availableActions({ userId: A, roles: ['society_admin'] }, member()).canManage).toBe(
      false,
    )
    expect(availableActions({ userId: A, roles: ['auditor'] }, member()).canManage).toBe(false)
  })
})

const request = (overrides: Partial<RequestRow> = {}): RequestRow => ({
  id: '00000000-0000-4000-8000-000000000001',
  target_user: B,
  change: 'grant',
  reason: 'Second trustee',
  requested_at: AT,
  requested_by: A,
  status: 'pending',
  decided_at: null,
  decided_by: null,
  decision_reason: null,
  ...overrides,
})

describe('buildRequestViews', () => {
  it('splits pending from decided and names the people involved', () => {
    const names = new Map([
      [A, 'Asha'],
      [B, 'Bilal'],
    ])
    const views = buildRequestViews(
      [
        request(),
        request({
          id: '00000000-0000-4000-8000-000000000002',
          status: 'approved',
          decided_by: C,
          decided_at: AT,
          decision_reason: 'Agreed',
        }),
      ],
      names,
    )
    expect(views.pending).toHaveLength(1)
    expect(views.pending[0]).toMatchObject({ targetName: 'Bilal', requesterName: 'Asha' })
    expect(views.decided).toHaveLength(1)
    expect(views.decided[0]).toMatchObject({ deciderName: null, decisionReason: 'Agreed' })
  })
})

describe('canDecide', () => {
  const views = buildRequestViews([request()], new Map())
  const pending = views.pending[0]
  if (!pending) {
    throw new Error('Expected one pending request')
  }

  it('lets a different super admin decide', () => {
    expect(canDecide({ userId: C, roles: ['super_admin'] }, pending)).toBe(true)
  })

  it('refuses the person who proposed it and the person it is about', () => {
    expect(canDecide({ userId: A, roles: ['super_admin'] }, pending)).toBe(false)
    expect(canDecide({ userId: B, roles: ['super_admin'] }, pending)).toBe(false)
  })

  it('refuses anyone who is not a super admin', () => {
    expect(canDecide({ userId: C, roles: ['society_admin'] }, pending)).toBe(false)
  })

  it('refuses a request that is already decided', () => {
    expect(
      canDecide({ userId: C, roles: ['super_admin'] }, { ...pending, status: 'approved' }),
    ).toBe(false)
  })
})
