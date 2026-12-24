# ADR-0008: Nonce-based CSP, with every public page rendered per request

**Date**: 2026-12-24
**Status**: accepted
**Deciders**: Project owner (accepted 2026-12-24); recorded at the end of Phase 1

## Context

Security ranks above user experience in the spec's priority order, and later phases put members' personal and financial data on the same web origin. A Content-Security-Policy is the main defence against injected scripts. Next.js 16 ships inline scripts for hydration and streaming. The policy can allow those only with `'unsafe-inline'`, with hashes of a fixed static build, or with a fresh nonce per request. Next.js applies a nonce only to pages it renders per request. The public site is small: 14 pages in 3 languages. Its users are on affordable Android phones.

## Decision

`apps/web/src/proxy.ts` creates a 16-byte random nonce for every request and sends `script-src 'self' 'nonce-…' 'strict-dynamic'` and `style-src 'self' 'nonce-…'`. It also sends `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, and `upgrade-insecure-requests` on https. Development adds only `'unsafe-eval'`, plus `'unsafe-inline'` for styles. The locale layout calls `await connection()`, so every page renders per request and receives the nonce. Only `robots.txt`, `sitemap.xml`, the Open Graph image and the icon stay static.

## Alternatives Considered

### Static pages with `'unsafe-inline'` scripts
- **Pros**: pages can be cached at the edge; fastest first byte.
- **Cons**: any HTML injection becomes script execution.
- **Why not**: it removes the protection the policy exists for, on the origin that will later hold member data.

### Static pages with script hashes
- **Pros**: static caching with a strict policy.
- **Cons**: Next.js 16 does not produce hashes for its inline scripts. Hashes would have to be extracted after every build and kept in step with the deployed files.
- **Why not**: fragile, and one mismatch blanks every page. It is worth revisiting if Next.js adds built-in hash support.

### No CSP on the public site, strict CSP only on member pages
- **Why not**: they share an origin, so a script injected into a public page runs with the same access as one on a member page.

## Consequences

### Positive
- No script runs unless the server issued it on that response. Tests check that every script carries the nonce and that the nonce changes on each request.
- One policy for the public site and the later member portal.

### Negative
- Pages cannot be served from a static or CDN cache, so every view costs a server render and time to first byte is higher. Measured on the Phase 1 homepage with 4× CPU slowdown and Slow 4G: LCP 1.54 s, CLS 0.
- Hosting must run Node for every page view, not only serve files.

### Risks
- Traffic spikes load the server directly. Mitigation: rate limiting and request limits at the hosting edge before launch, and cache only the static assets.
- A future third-party script would need to be loaded through a nonced script, or `'strict-dynamic'` would block it. That friction is intended.
