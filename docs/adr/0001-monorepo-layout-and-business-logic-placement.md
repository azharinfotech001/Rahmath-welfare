# ADR-0001: Monorepo layout and where business logic lives

**Date**: 2026-12-24
**Status**: accepted
**Deciders**: Project owner (accepted 2026-12-24); drafted with the architect and database-reviewer agents

## Context

The platform has three clients (public site with member portal, admin app, Expo mobile app) on one Supabase backend. The web portal and the mobile app must share the same business logic (spec section 12), and Supabase Edge Functions run on Deno, not Node. The team is small. The default proposal was a pnpm + Turborepo monorepo with `apps/web`, `apps/admin`, `apps/mobile`, `packages/shared` and `supabase/`.

## Decision

We keep pnpm + Turborepo and the three apps, and change the packages in three places:

| Path | Contents | Change from default |
|---|---|---|
| `apps/web` | Next.js App Router: public site and member portal (portal in its own route group with a stricter CSP). No third-party scripts on this origin. | kept |
| `apps/admin` | Next.js, separate deployment and origin, `noindex`, strict CSP, invite-only staff accounts, MFA (ADR-0007). | kept |
| `apps/mobile` | Expo, current SDK, `node-linker=hoisted` in the root `.npmrc`. | kept |
| `packages/money` | Integer-paise type, arithmetic, installment rule, INR formatting (ADR-0002). Pure TypeScript, no dependencies. | **extracted from shared**: Edge Functions (Deno) must import it without pulling in React or i18n catalogs, and it carries the highest test-coverage bar. |
| `packages/shared` | zod schemas, i18n catalogs and locale metadata, design tokens, generated Supabase types (CI fails on drift). | kept, minus money |
| `packages/ui-web` | React components shared by `apps/web` and `apps/admin`. | **added**: two callers from phase 2. |
| `packages/config` | Shared tsconfig, ESLint and Tailwind presets. | **added**: one copy instead of three. |
| `supabase/` | `migrations/` (RLS policies inside the migration that creates the table), `tests/database/` (pgTAP), `functions/`, `seed.sql` (demo data only). | kept |

A typed `packages/api-client` is deferred to phase 11, when the mobile app becomes its second caller. UI components are not shared between Next.js and Expo; only tokens, schemas, money and (later) the API client are.

**Where logic lives:**

1. Anything that changes money, a workflow status, a role or a document number is a Postgres function: one transaction, `SECURITY DEFINER`, `SET search_path = ''`, in a `private` schema PostgREST does not expose, reached through a thin `public` RPC that checks authorization itself.
2. Edge Functions only do work that needs external I/O or provider secrets: provider orders, webhooks, PDF rendering, SMS/email/push, the Auth SMS hook, signed upload URLs. They call database functions with the caller's JWT so `auth.uid()` is the real actor; only webhook and scheduled paths use the service role.
3. Next.js server actions and route handlers hold no business rules; they forward the user's JWT.
4. The test: if the mobile app would need a rule, it cannot live in Next.js.

This clarifies spec section 11 ("Edge Functions for privileged financial operations"): an Edge Function cannot hold one database transaction across several calls, so postings are single database-function calls and Edge Functions orchestrate around them.

## Alternatives Considered

### Separate repositories per app
- **Pros**: independent release cycles.
- **Cons**: generated types and schemas drift between repos.
- **Why not**: shared money and validation code is the point.

### Admin as a route group inside apps/web
- **Pros**: one deployment.
- **Cons**: shares an origin with the public site; an XSS bug there reaches staff sessions; no room for an access proxy or IP allowlist.
- **Why not**: staff sessions can move money. (RLS remains the real boundary either way; the separate origin is defence in depth.)

### Shared UI with react-native-web
- **Pros**: one component set.
- **Cons**: bundle size, SSR complexity, RTL inconsistencies.
- **Why not**: little real reuse between a marketing site, an admin console and a phone app.

### Business logic in Edge Functions or Next.js
- **Pros**: TypeScript everywhere.
- **Cons**: no transaction across calls; service-role access bypasses RLS; mobile cannot reuse Next.js code.
- **Why not**: financial correctness comes first.

### One `packages/shared` for everything
- **Pros**: fewer packages.
- **Why not**: Deno would import React-dependent i18n code to reach money helpers.

## Consequences

### Positive
- One place per rule; web and mobile cannot disagree about money.
- Admin attack surface is isolated and can sit behind an access proxy.

### Negative
- Two Next.js deployments to run and pay for.
- Exactly one React version across the workspace (pinned with `pnpm.overrides`), so Next.js and Expo upgrades must be coordinated.
- SQL holds most business logic, so pgTAP tests carry most of the correctness burden.

### Risks
- The Supabase CLI bundler may not accept imports from outside `supabase/functions`. Verify in phase 2; fallback is a build step that copies `packages/money` into `supabase/functions/_shared`.
- Expo with pnpm workspaces can break native autolinking; `node-linker=hoisted` is the pragmatic default and can be revisited.

## Blocked on

Hosting and account ownership ([V4, V5](../OPEN-QUESTIONS.md#accounts-and-vendors)). Local development is not blocked.
