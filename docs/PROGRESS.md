# Progress

Each phase appends a report here when it ends, in the format spec section 18 requires: what was implemented, database migrations, security policies, unfinished integrations, tests run, and blockers. Open decisions live in [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md); the task list lives in [PLAN.md](PLAN.md).

## Status

| Phase | Branch | Status |
|---|---|---|
| 0. ECC onboarding | phase-0-ecc-onboarding | done |
| Planning (architecture, ADRs, plan) | phase-0-ecc-onboarding | done (approved 2026-12-24) |
| 1. Brand and public website | phase-1-public-site | awaiting review |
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
