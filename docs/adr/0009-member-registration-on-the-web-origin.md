# ADR-0009: Member registration on the web origin: server-only Supabase access, server-checked uploads, SVG card

**Date**: 2026-12-25
**Status**: proposed
**Deciders**: Project owner (review pending); recorded at the start of Phase 3

## Context

Phase 3 puts the first personal data on `apps/web`: applicants sign in with a mobile OTP, fill in a form, upload identity documents and later download a membership card whose QR code anyone can scan. The public pages on that origin set no cookies and load nothing from other origins (ADR-0008). The plan (task 3.2) assumed signed upload URLs, which send the file from the browser straight to Supabase Storage. In that design the server never sees the bytes, so the "type checked from the file's content" acceptance test could only be met after the file is already stored. The membership card must show names in Latin, Urdu and Telugu scripts. The QR verification page is public, but the database grants nothing to `anon` (test `000`).

## Decision

- **The browser never calls Supabase**, as in `apps/admin`. Sign-in, the form, uploads and the card all go through server actions and route handlers. The CSP keeps `connect-src 'self'`. Session cookies are httpOnly, SameSite=Lax and Secure on https, and they are set only on the sign-in and portal paths. Public pages stay cookie-free.
- **Uploads pass through the server.** The server action reads the file and checks its size and its first bytes (JPEG, PNG or PDF signatures), whatever the declared type or file name says. It hashes the file with SHA-256. Then:
  1. It creates the document row through `add_application_document` with the applicant's own session, so the database checks ownership and the application status.
  2. It writes the object with the service role at `{owner_id}/{document_id}`.
  3. If the upload fails, it removes the row again.
  The Next.js server-action body limit is raised to just above the 5 MiB file limit.
- **Staff open documents only through a logged path.** The admin app calls `log_document_access`, which checks the role and writes the access log, then reads the file with the service role and streams it back with `nosniff` and a sandboxing CSP. The storage policy no longer lets staff read the bucket directly, so no document can be opened without a log row.
- **The membership card is an SVG built on the server.** It holds the member's name as text, so the browser shapes Urdu and Telugu correctly, and the QR code as SVG paths. All text is XML-escaped, and the response is a download with `nosniff` and `default-src 'none'`. The portal offers the SVG, plus a PNG that the browser draws from the same SVG on a canvas.
- **QR verification runs on the server with the service role.** The QR code holds `/{locale}/verify/{token}`, where the token is 128 random bits. The page calls `private.verify_member_card`, which only `service_role` may execute. It applies a per-client rate limit stored in the database and returns only the S14 fields. A suspended membership shows "Not active".
- **The portal is off unless `MEMBER_PORTAL_ENABLED=true`.** When it is off, the login and register pages keep their "not open yet" text and the portal paths return 404. It stays off in production until L7 (consent and privacy wording) and V2 (an SMS provider) are answered.

## Alternatives Considered

### Signed upload URLs straight from the browser
- **Pros**: large files never pass through the Next.js server.
- **Cons**: the content check could only run after the file is stored, and the CSP would need `connect-src` to allow the Supabase origin.
- **Why not**: an unchecked file would sit in the bucket until a later check removed it. Files are capped at 5 MiB, so passing them through the server is cheap.

### Card as a PDF built on the server
- **Pros**: one familiar file format.
- **Cons**: the PDF libraries for Node do not shape Arabic script, so Urdu names would print as disconnected letters. Telugu also needs shaping.
- **Why not**: a name printed wrongly on an identity card is worse than a less familiar file type. Members can still print the card from the browser.

### A public verification function granted to `anon`
- **Why not**: it would be the first `anon` grant, and the rate limit would then depend on the hosting edge (V4), which is not chosen yet.

## Consequences

### Positive
- Every stored document has passed the content check, and every staff view of one is logged.
- The CSP, the cookie rules and the `anon` boundary stay as Phases 1 and 2 left them.

### Negative
- `apps/web` now holds the service-role key on its server, as `apps/admin` already does. It is read only on the server, at run time, and never reaches the client bundle.
- An upload can leave an orphaned object if both the upload and its cleanup fail. That case is logged.

### Risks
- The rate limit identifies clients by the forwarded IP address, so it is only as reliable as the hosting proxy's `x-forwarded-for` header. Revisit when V4 is decided (threat model T23).
