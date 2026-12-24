# Implementation plan

**Status**: approved by the project owner on 2026-12-24.
**Source of truth**: [SPEC.md](SPEC.md). **Decisions**: [adr/](adr/README.md). **Questions for the society and its advisers**: [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md). **Phase reports**: [PROGRESS.md](PROGRESS.md).

Every task below follows the definition of done in [CLAUDE.md](../CLAUDE.md): UI, migration, RLS, server-side logic, zod validation, error handling, audit logging and passing automated tests, written test-first. Each phase runs on its own branch (`phase-N-short-name`), ends with E2E tests for its user journeys, the quality gate and a report in PROGRESS.md, and stops for review.

## 1. Architecture assessment

The repository is new: no code, schema or Lovable project to preserve. The default layout is kept with three changes ([ADR-0001](adr/0001-monorepo-layout-and-business-logic-placement.md)): `packages/money` is extracted from `packages/shared` so Deno Edge Functions can import it, and `packages/ui-web` and `packages/config` are added.

```
[apps/web: public + member portal]  [apps/admin: staff, MFA]  [apps/mobile: Expo]
            | member JWT (aal1)              | staff JWT (aal2)       | member JWT
            +--------------------------------+------------------------+
                                             v
          Supabase Auth (phone OTP via DLT SMS provider, email, TOTP MFA)
                                             |
          PostgREST: RLS on every table (reads; very limited direct writes)
                                             |
          public.rpc_* wrappers  ->  private.* SECURITY DEFINER functions
                                             |   (all money, status, role, numbering changes)
          Postgres: domain tables | ledger schema | audit_logs | notification_outbox
                                             |   pg_cron: overdue marking, reminders, integrity checks
          Edge Functions (Deno): payment orders, webhooks, PDFs, SMS/email/push, signed uploads
                   |                    |                          |
          Payment provider       PDF renderer              SMS, email, Expo push
          Storage (all buckets private; short-lived signed URLs)
```

Rules that hold in every phase:

- **Money** is integer paise in SQL ([ADR-0002](adr/0002-money-as-integer-paise.md)) and moves only through database functions that post to an append-only, balanced ledger ([ADR-0003](adr/0003-append-only-double-entry-ledger.md)). Balances are derived from the ledger, never stored.
- **Clients never** write ledger tables, payment states, roles, settings, workflow statuses, schedules, numbers or audit logs, and never read webhook payloads.
- **Legal posture** is a two-person, audited setting; lending, savings, offline cash and donations are off in production until the society's legal position is confirmed ([ADR-0004](adr/0004-configurable-legal-model.md)).
- **Payments** succeed only when the server has verified them with the provider, exactly once ([ADR-0005](adr/0005-payment-provider-adapter.md)).
- **Languages**: English, Urdu (right-to-left) and Telugu from the first page ([ADR-0006](adr/0006-multilingual-and-urdu-rtl.md)).
- **Staff** need TOTP MFA for every role; roles are read live and checked in the database ([ADR-0007](adr/0007-staff-mfa-and-role-enforcement.md)).

**Spec clarifications** (contradictions or gaps, resolved here; reverse any you disagree with):

| Spec says | Plan does |
|---|---|
| Section 9 lists one debit and one credit account per row; section 11 names `journal_lines`. | Journal entries with lines. |
| "NUMERIC or integer paise". | Integer paise. |
| "Edge Functions for privileged financial operations". | Postings are database functions; Edge Functions handle external I/O around them. |
| Loan status "Overdue"; installment statuses "Upcoming", "Due", "Overdue". | Computed from today's date in India, not stored. |
| Payment state "Reconciled" alongside "Successful" and "Reversed". | A separate reconciled attribute. |
| Loan statuses "Disbursed" and "Active". | One status, `active`, unless the society means something different. |
| "Loan allocated" is never defined. | The approved amount. |
| "Member selects an outstanding installment". | The selection sets the amount; money is applied oldest-installment-first (pending [S4](OPEN-QUESTIONS.md#society-policy)). |
| "Roles and Permissions" admin screen. | Assigns the fixed roles; does not create new permissions. |
| Donations, welfare programs, notifications and support appear in no phase. | Notifications and support start in phases 2–4; donations and welfare in phase 10. |
| Section 18: inspect the existing Lovable project. | Not applicable; the repository started empty. |

## 2. Prerequisites (before and alongside phase 1)

| ID | Task | Owner |
|---|---|---|
| P1 | Install pnpm (phase 1), the Supabase CLI and a Docker runtime (phase 2). None is installed yet ([T2](OPEN-QUESTIONS.md#technical-decisions-for-the-project-owner)). | Project owner |
| P2 | Send the legal and accounting questions (L1–L12, A1–A5) to the society's lawyer and CA. L1–L4 decide whether financial features can go live. | Society |
| P3 | Start long-lead registrations: SMS DLT (V2), payment-provider applications (V1), D-U-N-S for app stores (V6). | Society |
| P4 | Open society-owned Supabase (V5) and hosting (V4) accounts; create dev, staging and production projects. | Society |
| P5 | Ask the society for verified organization facts (O1–O9) and translators (S12). | Society |

## 3. Phases

### Phase 1: Brand and public website
**Branch**: `phase-1-public-site`. **Packages**: `apps/web`, `packages/money`, `packages/shared`, `packages/ui-web`, `packages/config`.

| ID | Task |
|---|---|
| 1.1 | Scaffold the monorepo: pnpm workspace, Turborepo, strict TypeScript, ESLint, Prettier, Vitest, Playwright; GitHub Actions CI running lint, typecheck, unit tests and build on every push. Commit `.env.example`. |
| 1.2 | `packages/money`: `Paise` branded type, safe-integer validation, deterministic `formatINR` with lakh/crore grouping and Western digits. |
| 1.3 | `packages/shared` i18n: English, Urdu and Telugu catalogs, locale metadata (direction, fonts), Indian date formatting in `Asia/Kolkata`, Indian mobile number schema (+91 and 10 digits starting 6–9), key-parity check in CI. |
| 1.4 | Design system from the spec palette, mobile-first, with three-script typography. Gold `#D4AF6A` fails contrast on white (about 2.1:1), so it is used for accents, and for text only on navy (about 7.1:1). |
| 1.5 | All 14 public routes in three locales; the homepage's 12 sections; the four call-to-action buttons. `/login` and `/register` say registration is not yet open; no form pretends to submit. |
| 1.6 | Placeholder system: every organization fact comes from one typed content file with a `verified` flag and renders visibly as "To be confirmed". `/privacy` and `/terms` show "Draft, pending legal review". |
| 1.7 | SEO: per-locale metadata, `hreflang` alternates, `sitemap.xml`, `robots.txt`, Open Graph images. |
| 1.8 | Accessibility to WCAG 2.2 AA: keyboard navigation, visible focus, 24×24 px minimum targets, reduced motion, screen-reader labels in all three languages. |
| 1.9 | Security headers: CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`; no third-party scripts. |

**Acceptance tests**
- Unit: `formatINR` returns `₹1,23,456.78` for 12,345,678 paise and `₹0.01` for 1 paisa; it rejects non-integers, unsafe integers and negative values; property test: format then parse gives back the input.
- Unit: mobile schema accepts `9876543210` and `+919876543210` and rejects `5876543210`, 9-digit and 11-digit numbers.
- i18n: every key exists in all three catalogs (CI fails otherwise).
- E2E: all 14 routes × 3 locales return 200 with the correct `lang`, `dir`, title and one `h1`; Urdu pages have `dir="rtl"` and no horizontal scroll at 360 px wide.
- E2E with axe: zero serious or critical violations on every route in every locale.
- A test fails if a phone number, address or registration number appears anywhere except the content file.
- `sitemap.xml` lists every route in every locale with alternates.
- Lighthouse (mobile) on the homepage: performance at least 90, accessibility 100, SEO 100.

**Blocked by**: nothing for the build; O1–O9 and S12 for go-live.

### Phase 2: Supabase schema, authentication and RLS
**Branch**: `phase-2-schema-auth-rls`. Split into 2a (identity and security) and 2b (ledger core), so later features cannot invent their own balances.

| ID | Task |
|---|---|
| 2.1 | `supabase init`, local stack, migration conventions; generate types into `packages/shared` with a CI drift check; run pgTAP in CI. |
| 2.2 | Migration: `private` and `ledger` schemas, extensions, revoke Supabase's default table privileges from `anon` and `authenticated`, revoke function `EXECUTE` from `PUBLIC`, shared triggers. |
| 2.3 | Enums for stable status sets. |
| 2.4 | `profiles`, `staff_profiles`, `roles` (seeded), `user_roles`; `private.has_role()` with the aal2 check; `private.current_member_id()`. |
| 2.5 | `audit_logs` with a generic trigger using a per-table column allowlist (no identity numbers, documents or raw payloads); append-only. |
| 2.6 | `organization_settings` (ADR-0004) with the two-person change RPC; `document_sequences` for gapless numbering. |
| 2.7 | `members`, `membership_applications`, `memberships`, `member_documents`, `consents` (tables and RLS; workflows come in phase 3). |
| 2.8 | Ledger core (ADR-0003): accounts seeded from the provisional chart (marked draft), entries, lines, balance, sealing and immutability triggers, `private.post_entry()`, accounting periods. |
| 2.9 | Private storage buckets and policies (`{member_id}/{document_id}` paths, no personal data in names). |
| 2.10 | `grant_role` and `revoke_role` RPCs (super admin at aal2, no self-grant, last super admin protected, auditor exclusive). |
| 2.11 | `notification_outbox` table and delivery worker skeleton (in-app only). |
| 2.12 | Auth configuration: phone OTP (local test numbers only; no real SMS until V2), email, staff TOTP, 10–15 minute JWT expiry, auth rate limits, CAPTCHA plan. |
| 2.13 | `apps/admin` shell: staff sign-in, MFA enrolment and challenge, assurance check in `proxy.ts`, staff invitations, role assignment screen. |
| 2.14 | `supabase/seed.sql` with demo data, every row labelled DEMO. |
| 2.15 | Threat model in `docs/security/threat-model.md`. |

**Acceptance tests** (pgTAP in `supabase/tests/database/`)
- `000_schema_invariants`: RLS on every exposed table; no grants to `anon`; every definer function pins `search_path`; every foreign key indexed; every view `security_invoker`.
- `010_rls_member_isolation`: member A reads zero rows of member B's data in every member-readable table, storage object and RPC.
- `020_rls_staff_matrix`: each role can do exactly what the published role matrix allows.
- `021_auditor_read_only`: an auditor can read authorized tables, and every insert, update, delete and write RPC fails.
- `030_role_escalation`: a member or staff user cannot insert or update `user_roles`, cannot self-grant, cannot remove the last super admin, and cannot change roles by editing their profile.
- `031_mfa_aal`: a staff user at aal1 is treated as having no staff role.
- `050_ledger_balance`: unbalanced, single-line, zero-line and late-appended entries are all rejected.
- `051_ledger_immutability`: update, delete and truncate of posted rows fail, including as `service_role`.
- `052_reversals`: an entry can be reversed exactly once; a reversal cannot be reversed.
- `100_audit_redaction`: audit rows exist for every change and contain no redacted columns.
- `110_numbering`: numbers are gapless and unique under concurrent issue.
- E2E: a staff user cannot see any admin data before completing TOTP.

**Blocked by**: nothing locally; V5 for hosted environments; A1 before the chart of accounts is final.

### Phase 3: Member registration and membership verification
**Branch**: `phase-3-membership`.

| ID | Task |
|---|---|
| 3.1 | Registration form (spec section 2 fields) in steps, mobile OTP sign-in, consent and declaration with versioned notice text, unique application reference. |
| 3.2 | Document upload through signed upload URLs: size limit, type checked from the file's content (not only its declared type), private bucket. |
| 3.3 | Workflow: submitted, under review, information required, approved, rejected; suspension on the membership. Transitions only through RPCs. |
| 3.4 | Admin review queue for membership officers: view documents (signed URLs, access logged), request information, approve, reject with reason, suspend. |
| 3.5 | Member ID issued at approval (gapless, format per S8). |
| 3.6 | Digital membership card (PDF/PNG) with a QR code carrying an opaque token; public verification page shows only the fields approved in S14, rate-limited, and shows "not active" after suspension. |
| 3.7 | Notifications: registration received, information requested, approved, rejected (in-app; SMS and email once V2 and V3 exist). |

**Acceptance tests**
- E2E: a person registers, a membership officer approves, a member ID is issued and the card downloads.
- pgTAP `040_separation_of_duties` (membership part): an officer cannot approve their own application; non-officers cannot approve.
- One open application per mobile number.
- A renamed executable uploaded as `.pdf` is rejected; a file over the size limit is rejected.
- QR verification returns only the approved fields, and "not active" after suspension.
- Every status change has an audit row with actor and reason.

**Blocked by**: V2 (real SMS), L6, L7, S8, S14, S15.

### Phase 4: Member portal and dashboard
**Branch**: `phase-4-member-portal`.

| ID | Task |
|---|---|
| 4.1 | Portal navigation (the 11 items in spec section 2), protected routes, portal CSP, session expiry handling. |
| 4.2 | Dashboard from a definer function (`my_dashboard()`): separate cards for contributions and each loan figure; empty states that are real query results, not sample numbers. |
| 4.3 | Transaction history from the ledger, filtered to the member. |
| 4.4 | Profile: edit allowlisted fields through an RPC; mobile number change requires OTP re-verification. |
| 4.5 | Notifications inbox. |
| 4.6 | Support tickets and messages (member side and admin side). |
| 4.7 | Mobile spike: an Expo shell that signs in and renders the dashboard in all three locales, to prove the monorepo and RTL setup early. Not a deliverable. |

**Acceptance tests**
- E2E with two members: each sees only their own data on every portal page.
- Dashboard figures equal values computed by SQL from fixture data.
- No card or total combines contributions, donations and loan balances.
- Support ticket of member A is invisible to member B and visible to authorized staff.

**Blocked by**: nothing beyond phase 3.

### Phase 5: Savings and contribution management
**Branch**: `phase-5-contributions`.

| ID | Task |
|---|---|
| 5.1 | `contributions` and `record_contribution`; offline payment request (maker) and approval (checker) creating payment, journal entry and receipt in one transaction. |
| 5.2 | `receipts`: gapless numbers, immutable snapshot, voided (never deleted) on reversal, verification token. |
| 5.3 | PDF rendering with correct Urdu and Telugu shaping (decide T3); receipt layout with the fields in spec section 7. |
| 5.4 | Contribution history, monthly and annual summaries, contribution statement PDF. |
| 5.5 | Corrections: reversal plus replacement with reason and a second approver. |
| 5.6 | Withdrawal requests, available only when `financial_model = authorized_savings`. |
| 5.7 | Admin contribution screens. |

**Acceptance tests**
- pgTAP `090_offline_maker_checker`: maker and checker must differ, and neither may be the paying member; nothing posts until approval.
- A receipt exists only for an approved, posted payment.
- Statement totals equal the ledger.
- A correction leaves the original, its reversal and the replacement, all audited.
- The withdrawal RPC raises an error under `contributions_only`.
- Visual snapshot: an Urdu and a Telugu receipt render shaped text correctly.

**Blocked by**: build not blocked. Go-live blocked by L2, A1, A2, A4, S6, S7, L4.

### Phase 6: Bila Sudi Qarz application and approval
**Branch**: `phase-6-loan-applications`.

| ID | Task |
|---|---|
| 6.1 | `loan_products` with `interest_bps = 0` enforced and fee fixed at ₹0 until L5 is answered. |
| 6.2 | Application form (spec section 4 fields), documents, guarantors only if S3 requires them, declaration and consent, unique application number. |
| 6.3 | Status transitions enforced in the database (draft through approved or rejected). |
| 6.4 | Loan officer review, document requests, committee review with recorded votes, quorum from `approval_policies`, final decision record. |
| 6.5 | Separation of duties: nobody reviews or approves their own application; no automatic or AI approval. |
| 6.6 | Notifications: received, documents requested, approved, rejected. |

**Acceptance tests**
- pgTAP `040_separation_of_duties` (loan part): the applicant cannot review or vote; one person cannot vote twice.
- Approval fails until quorum is met.
- A product with non-zero interest or fee cannot be created.
- A suspended member cannot apply.
- Invalid status transitions are rejected.
- E2E: full approval path and rejection path.

**Blocked by**: S1, S2, S3, L5, L11. `lending_enabled` stays off in production until L1 and L3 are answered.

### Phase 7: Loan allocation and disbursement
**Branch**: `phase-7-disbursement`.

| ID | Task |
|---|---|
| 7.1 | Ready-for-disbursement queue. |
| 7.2 | `record_disbursement`: maker-checker, unique method and reference, journal entry (debit loan receivable, credit bank or cash). |
| 7.3 | Schedule generation in the same transaction, using the ADR-0002 rule, as schedule version 1. |
| 7.4 | Loan account number; loan account details page (spec section 4 fields); member dashboard shows the loan. |
| 7.5 | Disbursement notification. |

**Acceptance tests**
- pgTAP `060_installment_math`: for principals from 1 paisa to ₹1 crore and 1 to 60 installments, installments sum exactly to the principal and differ by at most one unit; ₹60,000 over 12 months gives 12 × ₹5,000.
- pgTAP `061_due_dates`: first due 31 January gives 28 or 29 February then 31 March; leap years handled.
- The same rule in `packages/money` agrees with SQL on a shared case table (property test).
- A double-submitted disbursement creates one entry.
- A finance officer cannot disburse a loan to themselves.
- Outstanding principal equals the disbursed amount immediately after disbursement.

**Blocked by**: A1, S4, S8, L4.

### Phase 8: Monthly repayment management
**Branch**: `phase-8-repayments`.

| ID | Task |
|---|---|
| 8.1 | Installment statuses derived in a view (upcoming, due, partially paid, paid, overdue). |
| 8.2 | `apply_payment`: allocation oldest-first, partial and early repayment per S4, excess to unapplied receipts; offline repayments reuse the phase-5 maker-checker path. |
| 8.3 | Receipts showing remaining principal. |
| 8.4 | Schedule revision: a new version drafted from the current outstanding, approved by a different person, superseding the old one atomically, fully audited. |
| 8.5 | Waivers (maker-checker, posted to waivers account) only once A3 is answered. |
| 8.6 | pg_cron jobs: overdue detection and reminders through the outbox; fully repaid transition. |
| 8.7 | Repayment history and loan statements (PDF). |

**Acceptance tests**
- pgTAP `062_schedule_versioning`: an approved schedule cannot be edited; a revision needs a different approver.
- pgTAP `070_allocation`: partial, exact, early, excess and over-several-installments cases.
- `loan_integrity_violations` returns zero rows after the whole scenario suite (partial, full, reversal, revision, waiver).
- Integration: two payments applied concurrently to one loan never over-allocate.
- Overdue status flips at midnight India time, not UTC.

**Blocked by**: S4, S5, A3.

### Phase 9: Payment gateway and reconciliation
**Branch**: `phase-9-payments`.

| ID | Task |
|---|---|
| 9.1 | `payment_intents`, `create_payment_intent` RPC, `create-payment-order` Edge Function. |
| 9.2 | Provider adapter interface and contract tests (ADR-0005); first real adapter once V1 is chosen. |
| 9.3 | `payment-webhook`: raw-body signature check, store, then process in a separate transaction; poller for missed events; late captures; refunds and reversals. |
| 9.4 | Settlement fetch and reconciliation; bank-statement CSV import for offline matches; exceptions queue. |
| 9.5 | Admin: daily and monthly collections, pending and failed payments, offline entries, receipts, collection officer reports, reconciliation screens. |
| 9.6 | Member: "Make payment" flow showing "Pending" until the server confirms. |

**Acceptance tests**
- pgTAP `080_payment_state_machine`: only the allowed transitions succeed.
- pgTAP `081_webhook_replay`: the same event delivered twice gives one payment, one journal entry and one receipt.
- Integration: the same webhook delivered twice at the same moment still posts once.
- An invalid signature returns 401 and stores nothing but a hash log.
- An amount mismatch creates an exception and posts nothing.
- E2E: the member's success screen shows "Pending" until verification.
- Sandbox E2E against the chosen provider (**blocked until V1**).

**Blocked by**: V1 (integration marked blocked; interface and tests built), S11.

### Phase 10: Administrative dashboard, reporting, donations and welfare
**Branch**: `phase-10-admin-reporting`.

| ID | Task |
|---|---|
| 10.1 | The 13 dashboard metrics from live queries, with date filters and drill-down. |
| 10.2 | The 14 reports with PDF, CSV and Excel exports, permitted by role and audited per export. |
| 10.3 | Donations and receipts (wording per L8), switched on only when `donations_enabled`. |
| 10.4 | Welfare programs and distributions (maker-checker, posted to the ledger); administrative expenses. |
| 10.5 | Public transparency page showing only approved aggregates, with small counts suppressed. |
| 10.6 | Audit log viewer; staff management. |

**Acceptance tests**
- Every metric equals a SQL fixture expectation; drill-down rows sum to the parent figure.
- Each export is allowed only for permitted roles and writes an audit row.
- The transparency page never shows a figure below the minimum group size or any individual's data.
- Foreign donations are refused while `foreign_donations_enabled` is off.

**Blocked by**: L8, S13.

### Phase 11: Android and iOS applications
**Branch**: `phase-11-mobile`.

| ID | Task |
|---|---|
| 11.1 | The 16 screens in spec section 12, using the same RPCs as the web portal. |
| 11.2 | `packages/api-client`, now shared by web and mobile. |
| 11.3 | Secure token storage (`expo-secure-store`), session expiry, protected navigation. |
| 11.4 | RTL with reload on language change; fonts subset for mobile. |
| 11.5 | Push notifications with generic text (no amounts or names on the lock screen). |
| 11.6 | Low-data mode: caching, compressed images, no auto-loading media. |
| 11.7 | Provider-hosted checkout (blocked until V1); receipt download. |
| 11.8 | EAS build profiles and store listings. |

**Acceptance tests**
- Mobile E2E (Maestro) for sign-in, dashboard, schedule, payment pending state, receipt and membership card, in all three languages.
- Tokens are stored only in secure storage.
- Push payloads contain no amounts, names or loan numbers.
- Cold start and dashboard load within agreed budgets on a low-end Android emulator profile.

**Blocked by**: V6, V7, L9; V1 for payments.

### Phase 12: Security testing and production deployment
**Branch**: `phase-12-hardening-deploy`.

| ID | Task |
|---|---|
| 12.1 | Threat model review; security review against OWASP; dependency and secret scanning in CI. |
| 12.2 | External penetration test (society decision). |
| 12.3 | Rate limiting and abuse review across auth, uploads, verification pages and webhooks. |
| 12.4 | Backups: point-in-time recovery, plus encrypted off-site database dumps and storage sync; a restore drill with recorded evidence. |
| 12.5 | Monitoring and alerts: nightly ledger integrity check, failed webhooks, auth anomalies. |
| 12.6 | Data retention jobs per L12. |
| 12.7 | Production configuration: admin access proxy (T5), headers, no unverified placeholders (the build fails if any remain). |
| 12.8 | User acceptance testing with society management; go-live checklist and runbooks. |

**Acceptance tests**
- A restore into a fresh project passes the integrity checks.
- No CRITICAL or HIGH security finding open.
- No unverified placeholder in the production build.
- Every criterion in section 4 below is checked off.

**Blocked by**: all legal questions relevant to the features being switched on; V4, V5.

## 4. Spec section 17 acceptance criteria

| # | Criterion | Phase | Proven by |
|---|---|---|---|
| 1 | Members register and obtain approved membership | 3 | E2E registration and approval |
| 2 | Members view only their own records | 2, 4 | pgTAP `010`, portal E2E |
| 3 | Contributions correctly recorded | 5 | Maker-checker and ledger tests |
| 4 | Members see their verified contribution balance | 5 | Statement equals ledger |
| 5 | Approved loans appear in the member app | 7, 11 | E2E web and mobile |
| 6 | Disbursement separately tracked | 7 | Disbursement tests |
| 7 | Repayment schedules mathematically correct | 7 | pgTAP `060`, `061`, property tests |
| 8 | Monthly repayments can be initiated | 8, 9 | Offline path; provider path when V1 is answered |
| 9 | Only verified payments update balances | 9 | Webhook and state-machine tests |
| 10 | Duplicate callbacks create no duplicates | 9 | pgTAP `081`, concurrency test |
| 11 | Members download valid receipts | 5, 8 | Receipt tests, verification token |
| 12 | Administrators reconcile payments | 9 | Reconciliation tests |
| 13 | All corrections auditable | 2, 5, 8 | Reversal and audit tests |
| 14 | Role permissions enforced in database and server | 2 onward | pgTAP `020`, `021`, `030`, `031`, `040` |
| 15 | Backups can be restored | 12 | Restore drill evidence |
| 16 | Security and compliance reviews completed | 12 | Review reports, legal sign-off |
| 17 | Society completes user acceptance testing | 12 | UAT sign-off |

## 5. Top risks

| # | Risk | Mitigation |
|---|---|---|
| 1 | The society's legal status does not permit contributions, lending or both as designed. | Ship contributions-only with everything financial switched off; legal opinion before any financial feature goes live. |
| 2 | A financial correctness bug (rounding, double posting, race condition). | Database-enforced invariants, pgTAP and property tests, concurrency tests, nightly integrity check. |
| 3 | Payment providers refuse or delay onboarding. | Apply to two providers; offline recording is a first-class path. |
| 4 | App stores reject the member app under loan-app policies. | Position as a member-records app; legal advice early; web portal as fallback. |
| 5 | SMS OTP delayed by DLT registration, or abused (OTP pumping). | Start registration now; CAPTCHA and rate limits; email as fallback. |
| 6 | Backups exist but cannot be restored. | Point-in-time recovery plus off-site copies and quarterly restore drills. |
| 7 | Privacy breach of identity documents or financial data. | No Aadhaar numbers, private buckets, short-lived URLs, minimal audit payloads, DPDP review. |
| 8 | Urdu and Telugu text breaks in PDFs. | Shaping-capable renderer chosen in phase 5, with visual snapshot tests. |
| 9 | Separation of duties is impossible with very few active staff. | Raise early (S7); never solved by disabling the checks. |
| 10 | Accounts owned by a developer rather than the society. | All external accounts opened in the society's name (V1–V7). |
