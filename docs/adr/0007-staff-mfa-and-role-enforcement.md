# ADR-0007: Staff MFA and role enforcement

**Date**: 2026-12-24
**Status**: accepted
**Deciders**: Project owner (accepted 2026-12-24); drafted with the architect and database-reviewer agents

## Context

Spec section 10 requires Supabase Auth, MFA for privileged administrators, nine roles, strict server-side enforcement, read-only auditors, no role escalation from the client, and separation of duties (a loan officer cannot approve their own application; a finance officer cannot approve their own transaction). Members sign in with mobile OTP. Supabase MFA offers TOTP and records the assurance level (`aal1`/`aal2`) in the JWT, but has no recovery codes.

## Decision

- **Accounts**: staff accounts are invite-only (email, password and TOTP). Members use mobile OTP, with email optional. One identity per person: a staff member who is also a member uses one account with both, so self-dealing is detectable.
- **Roles**: a fixed role set defined in migrations (super admin, society admin, membership officer, loan officer, committee member, finance officer, collection officer, auditor). "Member" comes from an active membership, not a role grant. `user_roles` records `granted_by`, `granted_at`, `revoked_at`, `revoked_by`. The admin "Roles and Permissions" screen assigns roles; it does not define new permissions.
- **Checks**: `private.has_role(role)` is `STABLE SECURITY DEFINER` with `search_path = ''`, reads `user_roles` live (so revocation is immediate), and returns false unless `auth.jwt()->>'aal' = 'aal2'` for every staff role, auditors included. RLS policies and RPCs both use it, wrapped as `(select private.has_role(...))` so it runs once per statement. JWT `user_metadata` and custom claims are never used for authorization.
- **No escalation**: no client writes to `roles` or `user_roles`. `grant_role` requires a super admin at aal2, forbids self-grant, and grants only to staff with a verified authenticator. Auditor cannot be combined with an operational role (a database constraint, not only a function check). Members update only an allowlist of profile fields through an RPC.
- **Super admin is two-person** (amended 2026-12-24, society decision [S17](../OPEN-QUESTIONS.md#society-policy)): granting or removing super admin is proposed by one super admin and approved by a different one, and neither may be the person being changed. `grant_role`, `revoke_role` and `set_staff_active` refuse to make or remove a super admin on their own. The last super admin with a verified authenticator cannot be removed. The first two super admins are created once by `private.bootstrap_super_admins`, which only the database owner can run and which refuses once any super admin has existed. Without this, one super admin could promote a second account they control and approve their own settings changes.
- **Separation of duties** inside RPCs: applicant, reviewer, approvers and disburser are distinct people; nobody reviews, approves, disburses or records money for their own member record; maker and checker differ. The spec's "unless expressly authorized by an approved governance policy" exception is not built until the society adopts such a policy.
- **Admin app**: middleware (`proxy.ts`) checks the assurance level and redirects to the MFA challenge. This is for usability; RLS is the gate.
- **Recovery and sessions**: each staff member enrols two TOTP factors. A lost factor is reset through an audited Edge Function after out-of-band identity checks and a second super admin's approval. At least two super admins plus one sealed break-glass account. JWT expiry of 10–15 minutes project-wide (members refresh silently); the admin app enforces staff idle and absolute timeouts.

## Alternatives Considered

### SMS OTP as the second factor
- **Why not**: SIM-swap risk and per-message cost; the same phone may also be the first factor.

### Roles in JWT claims
- **Pros**: no table lookup.
- **Why not**: a revoked role keeps working until the token expires.

### Separate Supabase project for admin
- **Pros**: total isolation.
- **Why not**: two identities for staff who are also members would hide self-approval; one backend is required by the spec.

### Passkeys (WebAuthn)
- **Why not now**: verify Supabase support and revisit in phase 12; TOTP is available today.

## Consequences

### Positive
- A stolen staff password alone opens nothing; revoked roles stop working immediately.

### Negative
- Small volunteer teams must enrol authenticator apps and keep two factors.
- Strict separation of duties may need more active staff than the society has.

### Risks
- All super admins lose access. Mitigation: two super admins, the break-glass account, and a documented recovery runbook.

## Blocked on

Committee quorum and governance exceptions, who holds super admin, and the recovery procedure ([S2, S9](../OPEN-QUESTIONS.md#society-policy)).
