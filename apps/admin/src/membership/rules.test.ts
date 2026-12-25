import { describe, expect, it } from 'vitest'
import {
  QUEUE_STATUSES,
  applicationActions,
  applicationOutcome,
  canReadMembership,
  documentResponseHeaders,
  isDocumentMimeType,
  memberActions,
  memberOutcome,
  parseQueueFilter,
  type ApplicationFacts,
  type Viewer,
} from './rules.ts'

const officer: Viewer = { userId: 'officer', roles: ['membership_officer'] }
const admin: Viewer = { userId: 'admin', roles: ['society_admin'] }
const auditor: Viewer = { userId: 'auditor', roles: ['auditor'] }
const loanOfficer: Viewer = { userId: 'loans', roles: ['loan_officer'] }

const identityVerified = { kind: 'identity_proof', status: 'verified' } as const
const photoPending = { kind: 'photo', status: 'pending' } as const

function application(overrides: Partial<ApplicationFacts> = {}): ApplicationFacts {
  return {
    applicantId: 'applicant',
    status: 'under_review',
    documents: [identityVerified],
    ...overrides,
  }
}

describe('canReadMembership', () => {
  it('lets membership staff and auditors read, and no one else', () => {
    expect(canReadMembership(officer)).toBe(true)
    expect(canReadMembership(admin)).toBe(true)
    expect(canReadMembership(auditor)).toBe(true)
    expect(canReadMembership({ userId: 's', roles: ['super_admin'] })).toBe(true)
    expect(canReadMembership(loanOfficer)).toBe(false)
    expect(canReadMembership(null)).toBe(false)
  })
})

describe('parseQueueFilter', () => {
  it('defaults to the open queue and accepts only known filters', () => {
    expect(parseQueueFilter(undefined)).toBe('open')
    expect(parseQueueFilter('decided')).toBe('decided')
    expect(parseQueueFilter('all')).toBe('all')
    expect(parseQueueFilter('draft')).toBe('open')
  })

  it('never lists drafts, which the applicant has not sent', () => {
    for (const statuses of Object.values(QUEUE_STATUSES)) {
      expect(statuses).not.toContain('draft')
    }
    expect(QUEUE_STATUSES.open).toEqual(['submitted', 'under_review', 'info_required'])
  })
})

describe('applicationActions', () => {
  it('offers a membership officer the full review of a submitted application', () => {
    expect(applicationActions(officer, application({ status: 'submitted' }))).toEqual({
      isOwnApplication: false,
      canStartReview: true,
      canRequestInfo: true,
      canReviewDocuments: true,
      canApprove: true,
      approvalBlocker: null,
      canReject: true,
    })
  })

  it('stops starting a review once it has started', () => {
    expect(applicationActions(officer, application()).canStartReview).toBe(false)
  })

  it('offers nothing on an officer’s own application', () => {
    const own = applicationActions(officer, application({ applicantId: 'officer' }))
    expect(own.isOwnApplication).toBe(true)
    expect(own.canApprove || own.canReject || own.canReviewDocuments || own.canStartReview).toBe(
      false,
    )
  })

  it('offers nothing to staff who may only read', () => {
    for (const viewer of [admin, auditor, loanOfficer, null]) {
      const actions = applicationActions(viewer, application())
      expect(Object.values(actions).some((value) => value === true)).toBe(false)
    }
  })

  it('needs a verified identity document before approval', () => {
    const actions = applicationActions(officer, application({ documents: [photoPending] }))
    expect(actions).toMatchObject({ canApprove: false, approvalBlocker: 'identity' })
  })

  it('needs every document reviewed before approval', () => {
    const actions = applicationActions(
      officer,
      application({ documents: [identityVerified, photoPending] }),
    )
    expect(actions).toMatchObject({ canApprove: false, approvalBlocker: 'pending' })
  })

  it('waits for the applicant while information is requested, but can still reject', () => {
    expect(applicationActions(officer, application({ status: 'info_required' }))).toMatchObject({
      canRequestInfo: false,
      canReviewDocuments: false,
      canApprove: false,
      approvalBlocker: null,
      canReject: true,
    })
  })

  it('offers nothing once the application is decided', () => {
    for (const status of ['approved', 'rejected', 'withdrawn', 'draft'] as const) {
      const actions = applicationActions(officer, application({ status }))
      expect(Object.values(actions).some((value) => value === true)).toBe(false)
    }
  })
})

describe('memberActions', () => {
  it('lets a membership officer or society admin suspend an active member', () => {
    expect(memberActions(officer, { userId: 'm', status: 'active' })).toBe('suspend')
    expect(memberActions(admin, { userId: 'm', status: 'active' })).toBe('suspend')
  })

  it('offers reinstatement of a suspended member', () => {
    expect(memberActions(officer, { userId: 'm', status: 'suspended' })).toBe('reinstate')
  })

  it('offers nothing for the viewer’s own membership, an ended one, or read-only staff', () => {
    expect(memberActions({ ...officer, userId: 'm' }, { userId: 'm', status: 'active' })).toBe(null)
    expect(memberActions(officer, { userId: 'm', status: 'exited' })).toBe(null)
    expect(memberActions(officer, { userId: 'm', status: null })).toBe(null)
    expect(memberActions(auditor, { userId: 'm', status: 'active' })).toBe(null)
    expect(memberActions(null, { userId: 'm', status: 'active' })).toBe(null)
  })
})

describe('documents', () => {
  it('serves only the three stored types', () => {
    expect(isDocumentMimeType('application/pdf')).toBe(true)
    expect(isDocumentMimeType('image/jpeg')).toBe(true)
    expect(isDocumentMimeType('image/png')).toBe(true)
    expect(isDocumentMimeType('text/html')).toBe(false)
    expect(isDocumentMimeType('image/svg+xml')).toBe(false)
  })

  it('sends a document privately, unsniffable, unframeable and never cached', () => {
    const headers = documentResponseHeaders('image/png')
    expect(headers).toMatchObject({
      'Content-Type': 'image/png',
      'Content-Disposition': 'inline; filename="document.png"',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Frame-Options': 'DENY',
    })
    expect(headers['Content-Security-Policy']).toContain("default-src 'none'")
    expect(headers['Content-Security-Policy']).toContain('sandbox')
  })

  it('names a PDF as one and leaves the browser viewer unsandboxed', () => {
    const headers = documentResponseHeaders('application/pdf')
    expect(headers['Content-Disposition']).toBe('inline; filename="document.pdf"')
    expect(headers['Content-Security-Policy']).not.toContain('sandbox')
    expect(headers['Content-Security-Policy']).toContain("frame-ancestors 'none'")
  })
})

describe('outcomes shown after a decision', () => {
  it('names each application decision while the application still stands where it put it', () => {
    expect(applicationOutcome('reviewStarted', 'under_review')).toBe('reviewStarted')
    expect(applicationOutcome('infoRequested', 'info_required')).toBe('infoRequested')
    expect(applicationOutcome('approved', 'approved')).toBe('approved')
    expect(applicationOutcome('rejected', 'rejected')).toBe('rejected')
  })

  it('says nothing once the application has moved on, as on a reload or a shared link', () => {
    expect(applicationOutcome('reviewStarted', 'approved')).toBeNull()
    expect(applicationOutcome('infoRequested', 'under_review')).toBeNull()
  })

  it('shows nothing for anything else in the address', () => {
    for (const value of [
      undefined,
      '',
      'suspended',
      'documentVerified',
      'approved ',
      '__proto__',
    ]) {
      expect(applicationOutcome(value, 'approved')).toBeNull()
    }
  })

  it('names the two membership changes only while the membership is in that state', () => {
    expect(memberOutcome('suspended', 'suspended')).toBe('suspended')
    expect(memberOutcome('reinstated', 'active')).toBe('reinstated')
    expect(memberOutcome('suspended', 'active')).toBeNull()
    expect(memberOutcome('reinstated', null)).toBeNull()
    expect(memberOutcome('approved', 'active')).toBeNull()
    expect(memberOutcome(undefined, 'active')).toBeNull()
  })
})
