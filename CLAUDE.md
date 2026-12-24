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

To be filled in once the monorepo is scaffolded (build, test, lint, typecheck, dev, Supabase database tests).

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
