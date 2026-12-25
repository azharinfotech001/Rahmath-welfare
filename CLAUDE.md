# Rahmath Welfare Society platform

Source of truth: [docs/SPEC.md](docs/SPEC.md). Read it before any work. Its priority order decides every trade-off:
financial correctness > security > legal and regulatory compliance > member privacy > transparency > reliability > user experience > visual design.

Spec correction: this repository started with only a README. There is no existing Lovable project; ignore section 18's instructions to inspect or preserve one.

## Project docs

- [docs/PLAN.md](docs/PLAN.md): the spec's 12 phases broken into tasks, each with acceptance tests.
- [docs/PROGRESS.md](docs/PROGRESS.md): phase reports in the format spec section 18 requires.
- [docs/OPEN-QUESTIONS.md](docs/OPEN-QUESTIONS.md): decisions owed by the society or a lawyer, and blocked integrations.
- [docs/adr/](docs/adr/): architecture decision records.
- [docs/DESIGN.md](docs/DESIGN.md): design direction, tokens, typography and content states for the web apps.

## Commands

Run from the repository root (pnpm and Turborepo):

- `pnpm install`, then `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` (unit tests with coverage).
- `pnpm build`. The web build stops without `NEXT_PUBLIC_SITE_URL`; set it in `apps/web/.env.local` (see `apps/web/.env.example`). Rebuild after changing it or `SITE_INDEXABLE`.
- `pnpm test:e2e`: builds, then runs Playwright against `next start` on port 3100. Build with `NEXT_PUBLIC_SITE_URL=http://localhost:3100` for the SEO tests. First run: `pnpm --filter @rahmath/web exec playwright install chromium`.
- `pnpm --filter @rahmath/web dev`: development server. `pnpm --filter @rahmath/admin dev`: staff admin on port 3001 (needs `apps/admin/.env.local`, see `apps/admin/.env.example`).
- `pnpm test:e2e:admin` (local stack running, fresh `pnpm db:reset`): builds the admin app and the website, then runs the admin Playwright journeys on port 3101, with the website and its member portal on 3100. Build with `NEXT_PUBLIC_SITE_URL=http://localhost:3100`. First run: `pnpm --filter @rahmath/admin exec playwright install chromium`.
- Database (Docker running): `pnpm db:start`, `pnpm db:reset` (migrations plus demo seed), `pnpm db:test` (pgTAP), `pnpm db:lint`, `pnpm db:types` (commit the result; CI fails on drift). Conventions and demo accounts: [supabase/README.md](supabase/README.md).

## Definition of done (every feature, every phase)

A feature is done only when it has: UI, migration, RLS, server-side logic (an Edge Function or database function for anything financial), zod validation, error handling, audit logging and passing automated tests. For each feature:

1. ecc:tdd-workflow, failing test first. Money logic (installment rounding so installments sum exactly to the principal, ledger postings, idempotent payment webhooks) needs exhaustive unit tests, including edge cases.
2. /ecc:code-review, plus react-reviewer for web UI, typescript-reviewer, database-reviewer for SQL, and security-reviewer for auth, payments, uploads and personal data.
3. A conventional commit.

At the end of each phase: run ecc:e2e-testing for that phase's user journeys, /ecc:quality-gate and ecc:verification-loop. Then append the phase report required by spec section 18 to docs/PROGRESS.md (what was implemented, migrations, security policies, unfinished integrations, tests run, blockers) and stop for review.

Work on a branch per phase (phase-N-short-name). Ask before pushing or opening a PR with /ecc:pr main.

## Hard rules

- No fake payment success responses and no mocked "success" outside tests. If a provider decision or sandbox credentials are missing, build the provider interface and its tests, mark the integration blocked in docs/OPEN-QUESTIONS.md, and tell the user.
- Secrets only in .env.local (gitignored); commit an .env.example. Never put the Supabase service-role key in a web or mobile client.
- Demo data only in supabase/seed.sql for local development, clearly labeled as demo.
- Whenever a decision belongs to the society or needs legal review, ask the user instead of guessing.

## ECC rules

Project-local rules live in [.claude/rules/ecc/](.claude/rules/ecc/): common, typescript, web, react, react-native. They were installed with `install-apply.js --target claude-project --modules rules-core`, and the other 17 language packs were then deleted on purpose. `.claude/ecc/install-state.json` still lists those packs, so do not run an ECC repair here without pruning them again.
