# Supabase

The database, auth configuration and local development stack for the platform. Read
[docs/adr/](../docs/adr/) first: ADR-0003 (ledger), ADR-0004 (legal model) and ADR-0007 (staff MFA)
decide most of what is here.

## Local stack

Docker must be running. From the repository root:

| Command          | What it does                                                               |
| ---------------- | -------------------------------------------------------------------------- |
| `pnpm db:start`  | Starts the local stack, applies every migration and loads `seed.sql`.      |
| `pnpm db:reset`  | Drops the local database and rebuilds it from the migrations and the seed. |
| `pnpm db:test`   | Runs the pgTAP tests in `tests/database/`.                                 |
| `pnpm db:lint`   | Checks every function in `public` and `private` with plpgsql_check.        |
| `pnpm db:types`  | Regenerates `packages/shared/src/database/types.ts`.                       |

Studio runs at http://127.0.0.1:54323 and the local inbox at http://127.0.0.1:54324.
`pnpm exec supabase status` prints the local URL and keys; the local keys are public development
values and must never be used for a hosted project.

## Demo data

`seed.sql` is demo data for local development only. Every name starts with `DEMO`.

- Staff (email sign-in, password `DemoOnly2026Local`, then enrol TOTP): `demo.superadmin.a@example.com`,
  `demo.superadmin.b@example.com`, `demo.membership@example.com`, `demo.auditor@example.com`.
- Members (phone sign-in, code `123456`): `+91 90000 00001` and `+91 90000 00002`. `+91 90000 00003`
  has a submitted membership application.

Those three phone numbers are the only ones that can receive a code: no SMS provider is set up yet
(docs/OPEN-QUESTIONS.md), so the send-SMS hook refuses every other number instead of pretending to
send.

## Admin app against the local stack

`apps/admin` talks to this stack from the server only. Copy `apps/admin/.env.example` to
`apps/admin/.env.local` and fill it from `pnpm exec supabase status`, then run
`pnpm --filter @rahmath/admin dev` (http://localhost:3001). Invitation emails land in the local inbox;
their link opens `/auth/confirm`, which must be listed in `auth.additional_redirect_urls` in
`config.jsonc` (port 3001 for development, 3101 for the e2e tests). The email text is
`templates/invite.html`. Restart the stack after changing either.

`pnpm test:e2e:admin` builds the admin app and the website and runs the admin Playwright journeys on
port 3101, with the website on port 3100 and its member portal switched on. Its global setup deletes
every demo staff authenticator, so each run enrols new ones; any authenticator you set up for a demo
staff account by hand is removed. The membership journey registers test number 919000000004 from
nothing, so run `pnpm db:reset` before each run.

## Migration conventions

- One migration per feature, named `YYYYMMDDHHMMSS_short_name.sql`, created with
  `pnpm exec supabase migration new short_name`. Never edit a migration that has reached `main`; add a
  new one.
- Write the failing pgTAP test first. Every new table needs a row in the role matrix test
  (`020_rls_staff_matrix`) and, if members own rows, in `010_rls_member_isolation`.
- Every table in `public` has RLS enabled and the `private.audit_row()` trigger with an explicit
  column allowlist. Personal fields (date of birth, address, PIN code, storage paths, review notes)
  stay out of the allowlist.
- Default privileges grant nothing. Grant `select` to `authenticated` table by table; no role gets
  direct `insert`, `update` or `delete` on a `public` table.
- Anything that changes money, status, roles, settings or document numbers is a `security definer`
  function with `set search_path = ''`, fully qualified names, and its own authorization check.
  Internal functions live in `private`; the callable ones are thin `public` functions. Raise `42501`
  when the caller is not allowed and `P0001` when a business rule refuses.
- Staff permissions come from `private.has_any_role()`, which counts a role only at `aal2`, for an
  active staff profile, from a live grant. Do not read roles from JWT claims.
- Every foreign key has an index, and every view is `security_invoker`. `000_schema_invariants`
  checks this.
- After changing the schema run `pnpm db:types` and commit the result; CI fails when the types are
  stale.
