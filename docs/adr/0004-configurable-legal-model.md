# ADR-0004: Configurable legal model

**Date**: 2026-12-24
**Status**: accepted
**Deciders**: Project owner (accepted 2026-12-24); drafted with the architect and database-reviewer agents

## Context

The spec's legal boundary forbids presenting the society as a bank or NBFC and forbids activating deposit-taking, savings, lending or payment custody until the society's registration, governing documents and applicable law are verified. Section 3 asks for a configurable model: (A) authorized savings, only if legally permitted, or (B) member contribution records that are not withdrawable savings. If contributions are refundable on exit they may count as deposits, which changes both legality and accounting.

## Decision

`organization_settings` is a single row with:

- `financial_model`: enum `contributions_only` | `authorized_savings`, default `contributions_only`.
- Feature flags `lending_enabled`, `donations_enabled`, `offline_cash_enabled`, `foreign_donations_enabled`, all default `false` in staging and production. Only `supabase/seed.sql` turns them on, for local development, labelled as demo.

Changing any of these requires a super admin at MFA level aal2 and a second, different approver, and records the reference of the legal opinion or committee resolution in the audit log. All checks go through one function (`private.feature_enabled(...)`, `private.financial_model()`), used by RPCs and RLS alike. Under `contributions_only`, withdrawal-request RPCs raise an error and ledger account 2100 refuses postings. UI copy comes from i18n keys chosen by the model ("Recorded contributions", never "savings balance" or "available balance"), and the member dashboard never combines contributions, donations and loans into one figure. Switching models never reclassifies past entries; that would need its own migration and approval.

## Alternatives Considered

### Hard-code contributions-only
- **Pros**: simplest and safest.
- **Why not**: the spec requires the model to be configurable once legally verified.

### Environment variable per deployment
- **Pros**: no database work.
- **Why not**: no audit trail, no two-person control, and a redeploy could silently change the legal posture.

### Per-member account types
- **Why not**: premature; nothing needs it until savings is legally enabled.

## Consequences

### Positive
- The system cannot drift into unauthorized activity through a UI change or a misconfigured deploy.
- Every change of legal posture is attributable and approved.

### Negative
- Lending is off in production until the society confirms its legal position, so phases 6–9 can be built and tested but not switched on.

### Risks
- Staff pressure to enable a flag early. Mitigation: two-person rule plus a mandatory legal reference.

## Blocked on

Legal form and authority to lend and accept contributions, refundability of contributions, money-lending licensing and cash limits ([L1–L4](../OPEN-QUESTIONS.md#legal-and-compliance)).
