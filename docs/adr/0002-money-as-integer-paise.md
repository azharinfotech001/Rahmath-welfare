# ADR-0002: Money as integer paise

**Date**: 2026-12-24
**Status**: accepted
**Deciders**: Project owner (accepted 2026-12-24); drafted with the architect and database-reviewer agents

## Context

Financial correctness is the first priority. The spec allows "PostgreSQL NUMERIC or integer paise" and forbids JavaScript floating point as the source of truth (section 9). Repayment installments must sum exactly to the principal (section 5). Amounts travel through PostgREST JSON to web, admin, mobile and Deno clients, and are formatted in English, Urdu and Telugu.

## Decision

All money is stored as integer paise in `bigint` columns named `*_paise`, with `CHECK (amount_paise > 0)`; direction is a separate column, never a sign. Currency is INR only (`CHECK (currency = 'INR')` where a currency column exists). Authoritative arithmetic happens in SQL. In TypeScript, money is a branded `Paise` type validated with `z.number().int().safe()` at every boundary; TypeScript arithmetic is used only for previews and is tested against the same cases as SQL.

**Installment rule.** For principal `P` paise, `n` installments and rounding unit `u` (stored on the schedule version), with `q = P / u`, require `P % u = 0` and `q >= n`, then:

`amount_i = u × (q div n + (1 if i <= q mod n else 0))` for `i = 1..n`

The first `q mod n` installments carry one extra unit. Installments always sum to exactly `P` and differ by at most one unit. The spec example (₹60,000 over 12 months) gives 12 × ₹5,000. ₹10,000 over 3 months with `u = 1 paisa` gives ₹3,333.34, ₹3,333.33, ₹3,333.33. Due dates are `first_due + (i − 1) months`, computed from the first date (never from the previous installment) and clamped to the last day of the month, with the intended day stored as `anchor_day`. Dates use `Asia/Kolkata`.

**Formatting.** `packages/money` provides a deterministic `formatINR(paise, locale)` with Indian lakh/crore grouping (₹1,23,456.78). It does not depend on platform `Intl`, whose output differs between browsers, Hermes and PDF renderers. Digits default to Western (0–9) in all three languages; CLDR's default for `ur-IN` is Extended Arabic-Indic digits, so that is a society choice.

## Alternatives Considered

### NUMERIC(14,2)
- **Pros**: exact in Postgres; reads like rupees.
- **Cons**: PostgREST returns it as a JSON number that JavaScript parses as a float; rounding mode becomes ambiguous.
- **Why not**: integers are exact end to end.

### Strings across JSON
- **Pros**: safe beyond 2^53.
- **Cons**: parsing everywhere.
- **Why not**: 2^53 paise is about ₹90 lakh crore, far beyond this society's scale. Safe-integer validation catches any overflow.

### Remainder in the final installment
- **Pros**: every installment but the last is identical.
- **Cons**: with a ₹100 unit, ₹10,000 over 12 months becomes eleven × ₹800 and a final ₹1,200.
- **Why not**: a large final installment is unfair and harder to collect. Spreading keeps every installment within one unit.

## Consequences

### Positive
- No rounding drift; installment sums are provable with property tests.
- One formatter gives identical output on web, mobile and PDF receipts.

### Negative
- `sum(bigint)` returns `numeric` in Postgres; queries must cast back deliberately.
- Every API boundary needs the safe-integer check.
- The "monthly installment" shown to members can differ by one unit between months; the UI must show each installment's own amount.

### Risks
- A developer adds a float calculation in a UI component. Mitigation: lint rule against `parseFloat`/`toFixed` on money, and `Paise` as a branded type.

## Blocked on

Rounding unit and remainder placement, digit style and numbering formats ([S4, S8, S12](../OPEN-QUESTIONS.md#society-policy)). Defaults until answered: `u` = 1 paisa (installments shown to the paisa), remainder on the first installments, Western digits.
