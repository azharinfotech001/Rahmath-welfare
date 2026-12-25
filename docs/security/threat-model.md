# Threat model

**Scope**: the Supabase backend as of Phase 2 (auth, roles, member records, settings, audit log, storage, notifications), plus the controls later phases must keep. **Status**: living document; reviewed at the end of every phase and in Phase 12 (task 12.1). Priority order from the spec: financial correctness > security > legal compliance > privacy.

## What we protect

| Asset | Why it matters |
| --- | --- |
| Ledger and money records (Phase 5 onwards) | Members' contributions and loans. A wrong or forged entry is the worst outcome. |
| Staff roles and the financial-model settings | Whoever controls these can switch on lending or deposit-taking, or read every member's data. |
| Member personal data: names, phone numbers, dates of birth, addresses, identity documents | DPDP Act 2023 duties; harm to members if leaked. |
| The audit log | The record that lets the society and its auditor prove what happened. |
| Sign-in codes and sessions | Taking over a member or staff account. |

## Who might attack

- Someone on the internet with no account: probing the API, creating accounts, pumping SMS codes.
- A signed-in member reaching for other members' data or for staff powers.
- A staff member exceeding their role, or a staff account taken over (stolen password, SIM swap, lost laptop).
- One rogue super admin trying to act alone.
- A mistake: a seed file, test config or development key reaching the hosted project.

## Trust boundaries

1. Browser or app ↔ Supabase API (PostgREST, Auth, Storage). Only the anon key is in clients; the service-role key never is.
2. API role (`anon`, `authenticated`) ↔ tables. Default privileges grant nothing; `authenticated` gets `select` table by table, under RLS; no API role can write a `public` table directly.
3. Public RPC ↔ `private` functions. Every change goes through a `security definer` function with `search_path = ''` that checks the caller itself.
4. Staff at aal1 ↔ staff at aal2. A staff role counts only after MFA, read live from `user_roles`.
5. Database ↔ external providers (SMS, payments): none connected yet. Each is refused honestly until chosen (OPEN-QUESTIONS V1–V3).

## Threats and controls

Status: **done** means enforced and covered by a pgTAP test in `supabase/tests/database/`; **phase N** means owed by that phase; **launch** means a pre-launch check below.

| # | Threat | Control | Status |
| --- | --- | --- | --- |
| T1 | A member reads another member's records or files. | RLS on every table; storage paths are `{owner_id}/{document_id}` with a folder-owner policy. Tests `010`, `020`. | done |
| T2 | A signed-in user writes a table directly (grants themselves a role, edits settings). | No direct write privileges for any API role; invariants test `000`, escalation tests `030`. | done |
| T3 | A stolen staff password is enough. | Roles count only at aal2; roles are granted only to people with a verified authenticator, so a password holder cannot enrol the first factor of an already-privileged account. Tests `031`, `032`. | done |
| T4 | One super admin defeats a two-person rule by promoting a second account they control. | Super admin changes are two-person; neither person may be the one being changed; the proposer must still be a super admin at approval; settings approvals re-check the proposer too. Tests `033`, `040`. | done |
| T5 | All super admins lost, or the last one removed. | The last super admin with a verified authenticator cannot be removed or deactivated; break-glass account and recovery runbook (S9). | done in the database; runbook **launch** |
| T6 | A just-revoked super admin's in-flight call still succeeds; two removals race past "the last one". | Every staff-administration function takes one advisory lock before checking the caller. | done (no concurrency test yet; see gaps) |
| T7 | Auditor gains write power or another role. | Auditor exclusivity is a database exclusion constraint as well as a function check; auditor RPC refusals tested. Tests `021`, `032`. | done |
| T8 | Personal data accumulates in the permanent audit log. | Column allowlists per table: names, dates of birth, addresses, PIN codes, occupations, document paths and hashes, free-text member reasons and notification parameters stay out. Test `100`. Retention of what remains: L12. | done; retention **legal** |
| T9 | Audit log rewritten or truncated. | Update, delete and truncate rejected even for the owner; every table rejects TRUNCATE (row triggers would miss it). Tests `000`, `100`. | done |
| T10 | Operational staff see more personal data than they need. | Loan, committee, finance and collection staff read members only through `member_directory()` (number, name, status). Test `020`. | done; matrix approval S16 |
| T11 | Linked records point at different people, so money lands on the wrong member. | Composite foreign keys tie applications, memberships and documents to the same person; no self-approval. Test `060`. | done |
| T12 | Duplicate or blank document numbers. | Numbers are gapless per financial year under a row lock; each kind of document owns one prefix; overflow and missing prefixes are refused. Test `110`. | done |
| T13 | Demo data or demo accounts reach the hosted project. | `seed.sql` aborts unless it runs on the local stack (checks the local development JWT secret's hash); every demo row is labelled DEMO. | done |
| T14 | Fixed demo sign-in codes (`test_otp`) reach the hosted project. | `config.jsonc` is for the local stack only and is never pushed with `supabase config push`; hosted auth settings are set separately and checked. | **launch** |
| T15 | SMS pumping or code brute force. | No SMS is sent at all until a provider is chosen (the send-SMS hook refuses, without creating accounts); codes are six digits; auth rate limits; CAPTCHA plan below. Before launch: code lifetime of five minutes or less (the local CLI ignores this setting). | partly done; **launch** |
| T16 | Anyone creates email and password accounts, which cannot be deleted later (`profiles` restricts deletion). | Staff are invited; members sign up by phone. `private.before_user_created` refuses every account creation that is not a phone sign-up; the auth admin API, which staff invitations use, does not run the hook (both checked against the local auth server). Test `035`; e2e `invite.spec.ts`. An erasure path for unconfirmed accounts follows with L7. | done; hosted hook **launch**; erasure **phase 3** |
| T17 | Long-lived signed URLs to identity documents outlive a revoked role; downloads are not audited. | Staff downloads go through an Edge Function that issues short-lived URLs and writes an audit row. | **phase 3** |
| T18 | Staff write internal notes into fields the applicant can read (`decision_reason`, `status_reason`). | Internal notes get a staff-only table when the review screens are built. | **phase 3** |
| T19 | Ledger entries edited or posted unbalanced. | Append-only ledger with a deferred balance check, sealing and reversals (ADR-0003). | **2.8** |
| T20 | Payment webhooks replayed or forged. | Signature check and idempotency keys, posting through one ledger function (ADR-0005). | **phase 9** |
| T22 | Someone signs up with a future staff member's email before the invitation; inviting that address reuses the account and its password, so after the invitee accepts, the other person can sign in too (reproduced on the local auth server). | Invitations create the account first with the admin API, which refuses an address that already has an account, then invite that account (`src/staff/invitation.ts`); a failed invitation removes the account it created. T16 also stops the sign-up itself. Unit tests; e2e `invite.spec.ts`. | done |
| T23 | Auth rate limits are per IP, and every staff auth call reaches Supabase from the admin server's address, so one visitor can use up the shared sign-in and code-check limits and lock all staff out. | Supabase limits stay on. An app-side limit per client IP and per account, in front of the sign-in and authenticator actions, depends on the hosting (V4): which proxy header carries a client IP that cannot be forged. | **launch** (V4) |
| T24 | A stolen or unattended staff session stays usable as long as its refresh token is refreshed. | Hosted session time-box and inactivity timeout (S18). Staff pages re-check aal2 on every request. | **launch** (S18) |
| T25 | The invitation link is built from `ADMIN_SITE_URL` plus `/auth/confirm`. If that URL is missing from the hosted redirect allowlist, the auth server falls back to `site_url`, the public website, which would then receive the token. | Hosted `additional_redirect_urls` lists exactly the production `/auth/confirm` URL and no localhost entries; checked before launch. | **launch** |
| T21 | Local development stack reachable from the network. | The local stack binds its ports on all interfaces. Developers keep the machine's firewall on, and never load real member data locally. | developer practice |

## CAPTCHA plan (task 2.12)

- **When**: before the hosted project accepts real sign-ups, and before any SMS provider is connected (whichever comes first).
- **Provider**: Cloudflare Turnstile is the default choice: it is free, works without image puzzles on low-end Android phones, and Supabase Auth supports it. hCaptcha is the alternative. The society chooses (it owns the account; OPEN-QUESTIONS V-series).
- **Where**: phone sign-in (`/otp`), email sign-in for staff, password reset and sign-up. Supabase Auth checks the token server-side when `auth.captcha` is enabled; the web and mobile apps send the token with each auth call.
- **With it**: per-number limits in the SMS send hook once a provider exists (for example three codes per number per hour), and alerting on unusual send volume.
- **Locally**: CAPTCHA stays off in `config.jsonc`, so tests and the demo numbers keep working.

## Before the hosted launch

- [ ] Hosted auth settings checked by hand: `test_otp` empty; SMS code lifetime of five minutes or less; JWT expiry 900 s; exact HTTPS `site_url` and redirect URLs; leaked-password protection on; session time-box and inactivity limits set; CAPTCHA on.
- [ ] `supabase config push` is never run from this repository's `config.jsonc` (it holds local-only test numbers and placeholder provider values).
- [ ] `seed.sql` never run against the hosted project (it refuses, but do not try).
- [ ] Database network restrictions and SSL enforcement on; S3 protocol and unused storage features off.
- [ ] Studio's AI assistant is not used against real member data.
- [ ] The first two super admins named (S9), set up with authenticators, and created with `private.bootstrap_super_admins`; break-glass account sealed; recovery runbook written.
- [ ] The `before_user_created` hook enabled on the hosted project, pointing at `private.before_user_created` (T16); a test email sign-up is refused.
- [ ] Redirect allowlist holds exactly the production admin `/auth/confirm` URL (T25); `ADMIN_SITE_URL` is that origin over HTTPS.
- [ ] App-side rate limit for staff sign-in and authenticator codes in place for the chosen hosting (T23).
- [ ] Session time-box and inactivity timeout set to the values the society chose (T24, S18).

## Known gaps

- No two-session test yet for the staff-administration lock (T6). The numbering test shows the dblink pattern; extend it when the admin screens land.
- The in-app notification worker lives in `private`, so a service-role API client cannot call it; it will be scheduled with `pg_cron` or given a service-role-only wrapper when the first notification is sent (Phase 3).
- Settings and super admin proposals do not expire. Decide with S2 whether a stale proposal should lapse.
- Staff admin app (task 2.13):
  - No staff password reset yet. A staff member who forgets their password is invited again by a super admin, after their account is removed.
  - No recovery for a lost authenticator (recovery codes are still experimental in auth-js). A super admin removes the factor with the admin API, as the S9 runbook will describe.
  - If the invitation email goes out but the staff profile cannot be created, the action reports it and logs the new account's id; the technical custodian finishes the profile. There is no audit row for the invitation itself until then.
  - Database refusals (`P0001` messages) are written in English and shown as written, marked `lang="en"`, on Urdu and Telugu pages.
  - Accepting an invitation in a browser already signed in to another account replaces that session.
  - The server-side cookie adapter ignores cookie writes it cannot make. They only fail in Server Components, where the proxy has already refreshed the session.
