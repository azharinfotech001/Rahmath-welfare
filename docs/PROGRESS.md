# Progress

Each phase appends a report here when it ends, in the format spec section 18 requires: what was implemented, database migrations, security policies, unfinished integrations, tests run, and blockers. Open decisions live in [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md); the task list lives in [PLAN.md](PLAN.md).

## Status

| Phase | Branch | Status |
|---|---|---|
| 0. ECC onboarding | phase-0-ecc-onboarding | done |
| Planning (architecture, ADRs, plan) | phase-0-ecc-onboarding | done (approved 2026-12-24) |
| 1. Brand and public website | phase-1-public-site | done (merged, PR #2) |
| 2. Supabase schema, auth and RLS | phase-2-schema-auth-rls | done (merged, PR #3) |
| 3. Member registration and verification | phase-3-membership | awaiting review |
| 4. Member portal and dashboard | phase-4-member-portal | not started |
| 5. Savings / contribution management | phase-5-contributions | not started |
| 6. Bila Sudi Qarz application and approval | phase-6-loan-applications | not started |
| 7. Loan allocation and disbursement | phase-7-disbursement | not started |
| 8. Monthly repayment management | phase-8-repayments | not started |
| 9. Payment gateway and reconciliation | phase-9-payments | not started |
| 10. Admin dashboard and reporting | phase-10-admin-reporting | not started |
| 11. Android and iOS applications | phase-11-mobile | not started |
| 12. Security testing and production deployment | phase-12-hardening-deploy | not started |

---

## Phase 0: ECC onboarding (2026-12-24)

**Implemented**
- Removed an empty nested git repository at `docs/.git` that stopped the outer repository from tracking `docs/SPEC.md`.
- Installed project-local ECC rules (common, typescript, web, react, react-native) in `.claude/rules/ecc/` with `install-apply.js --target claude-project --modules rules-core`, then deleted the 17 unused language packs. The `arkts`, `nuxt` and `angular` packs match `*.ts`, `pages/**`, `middleware/**` and `*.service.ts` and would have applied wrong-framework guidance.
- Added `CLAUDE.md` (source of truth, definition of done, hard rules) and `.gitignore` (secrets, machine-local state).

**Migrations**: none. **Security policies**: none. **Unfinished integrations**: none.

**Tests run**: none (no code). The install-state file was validated as JSON with 122 recorded operations; the install-health projection was rerun successfully after installing `sql.js` into the ECC plugin folder.

**Blockers**: none for this phase. The development machine's global `~/.claude/rules/ecc/` still contains the `arkts`, `nuxt` and `angular` packs, which also load in this repository until removed there.

---

## Phase 1: Brand and public website (2026-12-24)

**Implemented**
- Monorepo (task 1.1): pnpm workspaces and Turborepo with strict TypeScript, ESLint, Prettier, Vitest and Playwright. CI runs `pnpm audit --audit-level=high`, format check, lint, typecheck, unit tests, build and the e2e suite; actions are pinned to commit SHAs.
- `packages/money` (1.2): integer-paise type, `formatINR` with lakh/crore grouping, parsing.
- `packages/shared` (1.3): English, Urdu and Telugu catalogs with a key-parity test, locale metadata, Indian date formatting in Asia/Kolkata, the Indian mobile schema and contrast-tested colour pairs.
- `packages/ui-web` and [DESIGN.md](DESIGN.md) (1.4): Tailwind v4 theme from the spec palette with Noto fonts for Latin, Naskh/Nastaliq and Telugu. Gold is used only as an accent, or as text on navy.
- `apps/web` (1.5–1.9): the home page and 13 public pages in `/en`, `/ur` (right to left) and `/te`, with the four calls to action. Login, register, membership, Bila Sudi Qarz and donations say they are not open; no form exists.
  - Every organization fact comes from `apps/web/src/content/organization.ts` and shows "To be confirmed" until it is confirmed and has a source. Privacy and terms show "Draft, pending legal review".
  - A test fails if a phone number, email, PIN code or registration number appears outside that file. Digits in Arabic-Indic and Telugu numerals are checked too.
  - SEO: per-page titles and descriptions, canonical and hreflang alternates, `sitemap.xml` (42 URLs), `robots.txt`, a shared Open Graph card (1200×630) and an icon.
  - Security: a per-request nonce Content-Security-Policy with `strict-dynamic` and no `unsafe-inline` scripts; HSTS, nosniff, `X-Frame-Options: DENY`, Referrer-Policy, COOP and Permissions-Policy. No cookies and no third-party scripts.
  - Environment: `NEXT_PUBLIC_SITE_URL` and `SITE_INDEXABLE` are validated with zod at build time. Until `SITE_INDEXABLE=true` with a public https URL, every page says noindex and `robots.txt` blocks crawling.

**Decisions and workarounds to review**
- Nonce CSP forces dynamic rendering: every page renders per request (`await connection()` in the locale layout), so pages are not statically cached. The alternative is static pages with a hash-based or `unsafe-inline` policy. Recorded as [ADR-0008](adr/0008-nonce-csp-and-dynamic-rendering.md).
- 404 handling: `notFound()` under the dynamic locale layout produced an empty error shell in Next 16.5. `src/proxy.ts` instead checks the closed list of 42 known paths and rewrites anything else to a 404 that renders the full localized not-found page. A new route must be added to `src/site/routes.ts` or it will 404 (a test covers the list).
- Page titles are complete per page (`Title | Rahmath Welfare Society`) rather than a layout template, because Next drops route metadata on a 404.
- The icon (`src/app/icon.svg`, navy square with a gold rule) and the Open Graph card (English text only) are placeholders until the society supplies a logo (O6).

**Migrations**: none (no database in this phase). **Security policies**: no RLS yet; the HTTP headers and CSP above.

**Unfinished integrations**: none in scope. Not yet built:
- Rate limiting: there are no endpoints yet; it belongs at the hosting edge before launch.
- CSP violation reporting.

**Tests run** (all passing on the final commit)
- Unit: money 64, shared 102, ui-web 21, web 218. Coverage is held at 90% per file for env, proxy, security, site and content.
- E2E, Playwright, 290 tests on mobile (Pixel 7, 360×800) and desktop (1440×900):
  - All 14 routes × 3 locales return 200 with the correct `lang`, `dir`, exact title and one `h1`, no console errors and no sideways scroll.
  - axe WCAG 2.2 AA: no serious or critical violations.
  - Security headers, a fresh nonce on every script, and no cookies.
  - Unknown paths return a localized 404.
  - SEO: sitemap, robots, canonical and alternates, the Open Graph image and the icon.
  - Journeys: language switch, skip link and the current-page marker.
- Lighthouse, mobile, homepage:
  - Accessibility 100, Best Practices 100.
  - SEO 100 on an indexable build. The pre-launch build scores 66 only because of the intended noindex.
  - Performance trace on 4× CPU slowdown and Slow 4G: LCP 1.54 s, CLS 0.00. The tool used reports no composite performance score, so the "performance at least 90" acceptance test is not yet measured as a score. Run Lighthouse CLI or PageSpeed on the deployed site to confirm.
- Rendered review at 360×800, 390×844, 768×1024 and 1440×900, plus Urdu and Telugu, with the design-direction evidence checker passing. One limit: no test forces a real render failure in the production build. The error view is covered by a server-render test only.
- Formatter quality gate, `pnpm audit` (no known vulnerabilities), and a production build.

**Blockers for go-live (not for the build)**
- Society facts: O1 registration, O2 address and hours, O3 phone, WhatsApp and email, O4 office-bearers, O5 mission and history, O6 logo, O7 impact figures and testimonials, O8 bank details, O9 domain.
- Legal: L8 12A/80G/FCRA wording; L10 privacy and terms text.
- Translation: S12. Urdu and Telugu are drafts and say so on every page. This includes the three strings changed to the future tense in this phase.
- The homepage copy, FAQ answers and the mission principles need the society's approval.
- HSTS `includeSubDomains`: confirm once the domain (O9) is known.

**Notes**
- Requests with malformed percent-encoding (for example `/en/%`) get a plain 500 from Next before the proxy runs, without the security headers.
- The development machine's global `~/.claude/rules/ecc/` still loads the arkts, nuxt and angular packs (see Phase 0).

---

## Phase 2: Supabase schema, authentication and RLS (2026-12-25)

**Implemented** (tasks 2.1–2.15, eight commits on `phase-2-schema-auth-rls`)
- Local stack (2.1): Supabase CLI config in `supabase/config.jsonc`, scripts `db:start`, `db:reset`, `db:test` (pgTAP), `db:lint` and `db:types`. Generated types live in `packages/shared`. CI runs pgTAP, the schema lint and a type-drift check.
- Foundation (2.2–2.3): `private` and `ledger` schemas. Default table privileges are revoked from `anon` and `authenticated`, and function `EXECUTE` is revoked from `PUBLIC`. Shared triggers and enums for stable status sets.
- Identity and roles (2.4, 2.10): `profiles`, `staff_profiles`, seeded `roles` and `user_roles`. `private.has_role()` treats a staff user below aal2 as having no staff role. All writes go through security-definer RPCs with an empty `search_path`:
  - `grant_role` and `revoke_role` refuse self-grants, protect the last super admin and keep the auditor role exclusive.
  - Super admin changes are two-person (S17): one super admin proposes, a different one approves, and neither may be the target. The first two are created by `private.bootstrap_super_admins`, which the custodian runs.
- Audit log (2.5): `audit_logs` is append-only. A generic trigger records changes through a per-table column allowlist, so identity numbers, documents and raw payloads are never copied.
- Settings and numbering (2.6): `organization_settings` (ADR-0004) changes only through a two-person RPC. `document_sequences` gives gapless numbers.
- Members (2.7): `members`, `membership_applications`, `memberships`, `member_documents` and `consents`, with RLS. Their workflows come in Phase 3.
- Ledger core (2.8, ADR-0003):
  - Accounts are seeded from the provisional chart and marked draft (A1).
  - Entries and lines must balance, have at least two lines and be sealed when posted.
  - Posted rows cannot be updated, deleted or truncated, even by `service_role`.
  - An entry can be reversed exactly once, and a reversal cannot itself be reversed.
  - Accounting periods, and `private.post_entry()` as the only way to post.
- Storage (2.9): private buckets with a folder-owner policy. File names carry no personal data.
- Notifications (2.11): `notification_outbox` and a delivery-worker skeleton, in-app only.
- Auth configuration (2.12):
  - Phone OTP with local test numbers only. The SMS hook returns 503, so no real SMS is sent until V2.
  - Staff TOTP, a short JWT expiry and auth rate limits.
  - A new `before_user_created` hook refuses every self-service sign-up except by phone. Staff accounts are created only by invitation.
- Staff admin app `apps/admin` (2.13), on port 3001:
  - Staff sign-in, then TOTP enrolment or challenge. `proxy.ts` and every staff page require aal2.
  - Invitations: an invitation link leads to setting a password, then to authenticator enrolment.
  - A staff list and a staff member page: grant and revoke roles, deactivate and reactivate, and propose and approve super admin.
  - English, Urdu (right to left) and Telugu, chosen by cookie.
  - The browser never calls Supabase. Every call runs in a server component or server action, so the CSP keeps `connect-src 'self'`. The service-role key is read on the server only, at run time.
- Seed (2.14): `supabase/seed.sql`, with every row labelled DEMO. Demo accounts are listed in `supabase/README.md`.
- Security documents (2.15): [security/role-matrix.md](security/role-matrix.md) and [security/threat-model.md](security/threat-model.md), threats T1–T25 with a launch checklist.
- Shared: the CSP and security headers moved into `@rahmath/shared/security`, so the website and the admin app use the same code.

**Found and fixed in review: account pre-hijack (threat model T22)**
Tests against the local auth server showed the attack. Someone who signs up with a future staff member's email keeps their own password after that person accepts an invitation, because the invitation reuses the unconfirmed account.
- Fix 1: invitations now create the account first, through the admin API, which refuses an email that already exists. Only then is the invitation sent. If the send fails, the new account is removed.
- Fix 2: the `before_user_created` hook refuses email sign-up.
- An e2e test covers both fixes.

**Decisions and deviations to review**
- Storage paths are `{owner_profile_id}/{document_id}`. Plan task 2.9 says `{member_id}/...`. The profile id is used so the folder policy can compare it with `auth.uid()` without a lookup. Neither form puts personal data in the path.
- Accepting an invitation in a browser that is already signed in replaces that session. This is documented as a known gap in the threat model.
- The admin app reads the assurance level from verified claims (`getClaims`) and the factor list, not from the session cookie. Reading the cookie alone would have let an edited cookie skip the authenticator step for a password change.

**Migrations** (12, in `supabase/migrations/`): `foundation`, `enums`, `audit_log`, `identity_and_roles`, `settings_and_numbering`, `members`, `storage`, `staff_administration`, `notifications`, `auth_hooks`, `ledger_core` and `refuse_email_self_signup`.

**Security policies**
- RLS is on for every exposed table, and `anon` has no grants.
- Members see only their own rows and files.
- Staff access follows the role matrix and requires aal2. Auditors can read but never write.
- Every definer function pins its `search_path`.
- Role, settings and super admin changes need two people where the spec requires it.
- The ledger and the audit log are append-only.
- Self-service sign-up by email is refused.
- The admin app sends the same headers as the website, with a nonce CSP. Its cookies are httpOnly and SameSite=Lax, and Secure on https.

**Unfinished integrations**
- SMS OTP provider (V2): blocked. The hook fails closed with 503.
- Hosted Supabase project (V5): not created. Everything runs on the local stack only.
- Email delivery: local Mailpit only. A production mail provider is needed before invitations can reach real staff.

**Tests run** (all passing on the final commit)
- pgTAP: 17 files, 364 tests. They include every acceptance test listed for this phase in PLAN.md, plus staff-admin hardening (`032`), the two-person super admin rule (`033`), auth hooks (`035`), two-person settings (`040`) and member links (`060`).
- Unit tests (Vitest): money 64, shared 176, ui-web 21, web 193, admin 182. Admin coverage is 100% of statements, lines and functions, and branch coverage passes the thresholds.
- Admin e2e (Playwright, 9 tests, axe WCAG 2.2 AA on each screen):
  - No admin data is visible before TOTP (the acceptance test). Security headers and a nonce are checked.
  - A wrong password keeps the email and clears the password.
  - The auditor journey.
  - Self-service sign-up is refused, and inviting an existing account is refused.
  - The full invitation: email, accept, set password, enrol an authenticator. A used link is refused. A role is then granted, then revoked.
  - Deactivate and reactivate a staff member.
  - The two-person super admin rule, with a second super admin approving.
- Website e2e: 290 tests pass (regression check after the shared changes).
- format:check, lint, typecheck, `pnpm audit --audit-level=high` (no known vulnerabilities), db:lint (clean), db:types (no drift) and a production build of all five packages.

**Known gaps** (in the threat model, not blocking review)
- No concurrency tests yet for the ledger or the staff-admin locks. The ledger is append-only, so these tests need a disposable database, not the shared local one.
- No staff password reset and no way to recover a lost authenticator (S9).
- A half-finished invitation leaves no audit row.
- Database refusal messages are in English only.

**Blockers for go-live (not for the build)**
- Society decisions:
  - S9: who holds super admin, who keeps the break-glass account, and what to do if an authenticator is lost.
  - S16: confirm the role matrix.
  - S18: staff session time-box and inactivity timeout.
  - S12: review the Urdu and Telugu admin strings, which are drafts.
  - A1: the chart of accounts.
  - L12: record retention.
- Vendors and hosting:
  - V2: an SMS provider.
  - V4: hosting, which also decides the per-IP auth rate limit (T23).
  - V5: the Supabase plan and region.
  - A production mail provider.
- Before launch: the production redirect allowlist (T25), with every item in the threat model's launch checklist.

## Phase 3: Member registration and verification (2026-12-25)

**Implemented** (tasks 3.1–3.7, seven commits on `phase-3-membership`)
- Registration (3.1): the member portal in `apps/web` (`/[locale]/portal`), behind `MEMBER_PORTAL_ENABLED`, which is off by default (ADR-0009).
  - Signing in and registering are one step: a code sent by SMS to an Indian mobile number. Only the local test numbers work until an SMS provider exists (V2).
  - The applicant enters their details, uploads documents and accepts the declaration, in English, Urdu (right to left) or Telugu.
  - The declaration text is versioned (`draft-2026-12-25`) and marked pending legal review (L7). The form posts the version the applicant saw, and the server checks it against the current one, so a consent is never recorded against text the applicant was not shown.
  - Each application gets a reference `RWS-A-YYYY-NNNNNN` when it is sent.
  - The browser never calls Supabase. Sessions are in httpOnly cookies, and every form is a server action with zod validation; the database checks everything again.
- Documents (3.2): JPEG, PNG or PDF, up to 5 MB, at least one identity document. The type is decided from the file's first bytes, never from its name or declared type. Files go to the private bucket through the server, and an upload counts only once the server has stored and confirmed it. No Aadhaar numbers are stored (S15).
- Workflow (3.3): draft, submitted, under review, information required, approved, rejected; suspension and reinstatement on the membership. Every change goes through a security-definer function and is recorded in `membership_events`, with who acted and why.
- Admin review (3.4): an applications queue and an application page in `apps/admin` for membership officers.
  - Start a review, verify or reject each document with a note, ask for more information, approve, or reject with a reason. A member page suspends and reinstates.
  - Documents open only through the admin app's `/documents/[id]` route. It checks aal2 and the role, records the opening in `document_access_log`, then streams the file under its own strict policy. There are no signed URLs. Documents of an application that was never sent cannot be opened.
  - History names the staff member who acted, through `staff_names()`, because officers cannot read other staff profiles.
- Member ID (3.5): `RWS-M-NNNNNN`, gapless, issued at approval (S8).
- Card (3.6): an SVG and PNG card with a QR code that carries only a random 128-bit token. The public check page shows the member ID, the first name and whether the membership is active, nothing else (S14). It is rate-limited per client and says "not active" after suspension. Long names wrap and shrink instead of running under the QR code.
- Notifications (3.7): received, information requested, approved and rejected are queued in `notification_outbox` (in-app). The portal does not list them yet (phase 4 dashboard); SMS and email wait for V2 and V3.
- Abuse limits (threat model T29): before each code is sent or checked, and before each upload and save, the server asks `allow_portal_action()`. It counts per client, per number and client together, and per number or member, all as keyed hashes.

**Found and fixed in review** (react, TypeScript, security and database reviewers)
- Consent could be recorded against a newer declaration than the one shown. The posted version is now checked.
- "Remove" was offered on verified documents. It is now hidden, and removing asks for confirmation.
- The admin proxy replaced the document route's strict CSP with the page CSP. The route now keeps its own.
- Decision confirmations disappeared when the page changed. The page now reloads with an allowlisted `?outcome=`, shown only while the record is still in that state.
- Sign-in codes shared Supabase Auth's per-address limit, so one person could lock everyone out or spend the SMS quota. App-side limits now run first. A second review found that a client over its limit still used up the numbers it named, and that plain hashes of phone numbers can be reversed; the client is now counted first, codes are also counted per number and client, and keys are HMACs with `RATE_LIMIT_SECRET`.
- Officers could not see colleagues' names in History.
- Forms lost the typed mobile number or document type after an error. Focus now moves to the first error or to the confirmation.

**Decisions and deviations to review**
- The number formats `RWS-M-NNNNNN` and `RWS-A-YYYY-NNNNNN` (S8) are constants in the numbering functions, not organization settings, although the chosen option said "stored as settings". Changing them before launch is a one-line migration; staff cannot change them at run time.
- The answer "ignore" (consent text and SMS) was read as: draft consent text, versioned and marked pending legal review; OTP with local test numbers only; the portal off by default.
- Plan tasks 3.2 and 3.4 said signed URLs. Instead, uploads go through the server and staff read files through a logged route (ADR-0009), so no link to an identity document can outlive a revoked role.
- The card is SVG and PNG, not PDF. A PDF with Urdu and Telugu text shaping waits for decision T3.
- The rate-limit numbers (T29) are technical safeguards chosen by the developer, not society policy. They can be changed in one migration.
- ADR-0009 is still marked proposed.

**Migrations** (3): `membership_workflow`, `membership_review_fixes` and `portal_action_limits`.

**Security policies**
- Applicants read and change only their own application, documents and consents, and change them only while the application is a draft or needs information.
- Staff read applications and documents only as super admin, society admin, membership officer or auditor, at aal2. No one reads the bucket directly; staff open files only through the logged function.
- `document_access_log` and `membership_events` are append-only.
- The card check and the portal limits can be called by the service role only. Their counters hold keyed hashes, never phone numbers or addresses.
- Review functions refuse an officer's own application (same account). A second account is still open (S19, T28).
- New server secret: `RATE_LIMIT_SECRET` (in `apps/web/.env.example`). Without it, sign-in, uploads, saves and card checks refuse.

**Unfinished integrations**
- SMS (V2): blocked. Only the local test numbers can sign in.
- CAPTCHA (V8): blocked until the society chooses a provider. The app-side limits do not stop direct calls to Supabase Auth with the publishable key.
- Email (V3) for notifications: not started.

**Tests run** (all passing on the final commit)
- pgTAP: 21 files, 487 tests, including `041` (workflow), `042` (documents and card), `043` (review fixes) and `044` (portal limits).
- Unit tests (Vitest): money 64, ui-web 21, shared 253, web 334, admin 204.
- Admin e2e (Playwright, 13 tests, axe WCAG 2.2 AA on each staff screen). The Phase 3 journey crosses both apps:
  - The applicant signs in with a code. A renamed program and an oversized file are refused, a PDF is uploaded, consent is required, and a reference is issued.
  - The officer opens the document through the logged route (its strict headers are checked; signed out, the same address goes to sign-in).
  - The officer asks for more information; the applicant answers and sends again; the officer verifies the document and approves. The member ID is issued, and History names the officer.
  - The card image renders, and the QR check shows the first name only.
  - Suspension shows "not active"; reinstatement shows "active".
- Website e2e: 290 tests.
- format:check, lint, typecheck, `pnpm audit --audit-level=high` (no known vulnerabilities), db:lint (clean) and db:types (committed).

**Known gaps** (not blocking review)
- No admin screen for the document access log yet; auditors read it in the database.
- A file that is stored but never confirmed (the server failed between storing and confirming) stays in the bucket. A clean-up job is owed.
- No e2e yet for rejecting a document or an application.
- Staff-only internal notes are owed (T18, phase 4).
- The Urdu and Telugu strings and the district names are drafts (S12).
- The admin e2e needs a fresh `pnpm db:reset` before each run (the test applicant can join once).

**Blockers for go-live (not for the build)**
- L7: lawful consent text, privacy notice and retention periods.
- S19: how to stop an officer approving their own application from a second account.
- V2 (SMS), V8 (CAPTCHA), and V4 (hosting, which decides whether `x-forwarded-for` can be trusted).
- Every new item in the threat model's launch checklist: hosted Auth limits, `RATE_LIMIT_SECRET`, and a daily SMS cap with the SMS provider.
