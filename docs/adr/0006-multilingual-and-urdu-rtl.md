# ADR-0006: Multilingual support and Urdu right-to-left layout

**Date**: 2026-12-24
**Status**: accepted
**Deciders**: Project owner (accepted 2026-12-24); drafted with the architect and database-reviewer agents

## Context

The platform must work in English, Urdu and Telugu (spec section 1), mobile-first, for users with limited technical knowledge on affordable Android phones. Urdu is right-to-left; Telugu needs taller line height; receipts and statements are PDFs, and notification templates are configurable per language (section 13). Retrofitting RTL later is expensive, so it lands in phase 1.

## Decision

- **Web routing**: locale-prefixed routes `/en`, `/ur`, `/te` (English default); `<html lang dir>` set per locale; `hreflang` alternates for SEO.
- **Strings**: ICU message catalogs in `packages/shared`, with a CI check that every key exists in all three languages. Human translators review Urdu and Telugu; machine translation is only a draft. Notification templates live in the database per language, not in the catalogs.
- **Layout**: CSS logical properties only (Tailwind `ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`); lint forbids physical utilities (`ml-`, `left-`). Only directional icons mirror. Amounts, phone numbers, IDs, dates and charts never mirror; they are isolated with `<bdi>` or `dir="ltr"`.
- **Fonts** (self-hosted, subset): Urdu uses Noto Nastaliq Urdu for headings and Noto Naskh Arabic for body text, because Nastaliq is large and slow on low-end phones; Telugu uses Noto Sans Telugu with taller line height. Final choice after testing with society members.
- **Numbers and dates**: Western digits by default in all languages (ADR-0002); Indian date format (24/12/2026 and 24 Dec 2026 styles) in `Asia/Kolkata`.
- **Mobile**: `I18nManager.forceRTL` requires an app reload, so changing to or from Urdu reloads the app.
- **PDFs**: Urdu and Telugu need complex text shaping, which common JavaScript PDF libraries do not do. Rendering approach is decided in phase 5 (HTML-to-PDF service or a shaping engine), with visual snapshot tests.

## Alternatives Considered

### Separate RTL stylesheet
- **Why not**: two stylesheets drift; logical properties give one source.

### Nastaliq everywhere
- **Pros**: the script Urdu readers expect.
- **Why not**: font size and render cost on cheap Android devices; kept for headings.

### Client-side machine translation
- **Why not**: financial and legal wording must be exact and reviewed.

## Consequences

### Positive
- All three languages are first-class from the first page.

### Negative
- Every component must be tested in RTL; Playwright runs key pages in all three locales.
- Font payloads need careful subsetting.

### Risks
- Untranslated or wrongly translated financial terms. Mitigation: key-parity check plus review by society-appointed translators.

## Blocked on

Translators for Urdu and Telugu, digit style and font preference ([S12](../OPEN-QUESTIONS.md#society-policy)). PDF rendering approach ([T3](../OPEN-QUESTIONS.md#technical-decisions-for-the-project-owner)).
