# Progress

Each phase appends a report here when it ends, in the format spec section 18 requires: what was implemented, database migrations, security policies, unfinished integrations, tests run, and blockers. Open decisions live in [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md); the task list lives in [PLAN.md](PLAN.md).

## Status

| Phase | Branch | Status |
|---|---|---|
| 0. ECC onboarding | phase-0-ecc-onboarding | done |
| Planning (architecture, ADRs, plan) | phase-0-ecc-onboarding | done (approved 2026-12-24) |
| 1. Brand and public website | phase-1-public-site | not started |
| 2. Supabase schema, auth and RLS | phase-2-schema-auth-rls | not started |
| 3. Member registration and verification | phase-3-membership | not started |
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
