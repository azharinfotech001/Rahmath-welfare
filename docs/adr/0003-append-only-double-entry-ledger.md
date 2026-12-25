# ADR-0003: Append-only double-entry ledger

**Date**: 2026-12-24
**Status**: accepted
**Deciders**: Project owner (accepted 2026-12-24); drafted with the architect and database-reviewer agents

## Context

Spec section 9 requires an append-only double-entry ledger in which every journal entry balances, posted records are never deleted, and corrections are reversal plus replacement entries. Section 9's field list implies one debit account and one credit account per row, while section 11 names `journal_lines`; one row per entry cannot represent a split posting such as a gateway settlement (bank plus fee against clearing). Contributions, loans, repayments, donations and welfare distributions all post to the same ledger.

## Decision

The ledger lives in a `ledger` schema that PostgREST does not expose:

- `ledger_accounts`: code, name, type (asset, liability, equity, income, expense), the dimensions each account requires (member, loan, program, collector), `posting_allowed`, `is_provisional`.
- `journal_entries`: `entry_no`, kind, `txn_date`, `posted_at`, unique `idempotency_key`, `(source_type, source_id, source_revision)` unique, unique `reverses_entry_id`, `created_by`, `approved_by`, `created_xid`.
- `journal_lines`: `entry_id`, `line_no`, `account_code`, `side` (debit or credit), `amount_paise > 0`, and dimensions `member_id`, `loan_id`, `program_id`, `collector_id` (an active staff member holding cash).

Enforcement:

- **Balance**: a `DEFERRABLE INITIALLY DEFERRED` constraint trigger on both tables requires at least two lines and equal debit and credit totals per entry.
- **Sealing**: lines can only be added in the transaction that created their entry, so a balanced pair cannot be appended to an old entry later.
- **Append-only**: `BEFORE UPDATE OR DELETE` and `BEFORE TRUNCATE` triggers raise, and `INSERT, UPDATE, DELETE, TRUNCATE` are revoked from `anon`, `authenticated` and `service_role`.
- **Posting**: only `private.post_entry()` and `private.reverse_entry()` write the ledger, and no API role can execute it. Domain functions (`record_disbursement`, `apply_payment`, `approve_offline_payment`, ...) call it. There is no generic "post a journal" endpoint.
- **Corrections**: a reversal entry with flipped sides and `reverses_entry_id` (unique, so an entry is reversed at most once), then a replacement entry. A reversal is never itself reversed. A business record has one standing entry at a time: its replacement can be posted only once the earlier entry is reversed, and takes the next `source_revision`. A reversal records its own `approved_by`, and still posts when an account has since been closed to postings.
- **Balances are derived** from journal lines through `security_invoker` views and definer functions (members get `my_*` functions, never ledger access). There are no stored balance columns. A view `loan_integrity_violations` (ledger outstanding versus schedule minus allocations and waivers) must return zero rows in tests and in a nightly check.
- **Periods**: accounting periods on the April–March financial year; postings dated in a closed period, or in any year before a closed period, are rejected. A period closes only after it ends and after every earlier period, and never reopens. Accounts that need a loan or program refuse postings until the phase that creates those tables adds the foreign key. Lock order everywhere: payment intent, then loan, then sequence row.

**Provisional chart of accounts** (control accounts plus dimensions, not one account per member or loan). All balances are internal records, never described as bank-held balances.

| Code | Account | Dimensions |
|---|---|---|
| 1000 | Cash in hand | collector |
| 1010 | Bank (one per real account) | |
| 1020 | Payment gateway clearing | |
| 1100 | Loan principal receivable | member, loan |
| 2000 | Member contributions (type pending legal and CA advice) | member |
| 2100 | Authorized savings (inactive; posting blocked) | member |
| 2200 | Unapplied receipts | member |
| 3000 | Society fund and opening balances | |
| 4000 / 4010 | Donations, unrestricted / restricted | program |
| 5000 | Welfare distributions | program |
| 5100 / 5200 | Administrative expenses / gateway charges | |
| 5300 | Loan waivers and write-offs | member, loan |

## Alternatives Considered

### One debit and one credit account per row (spec section 9 read literally)
- **Pros**: simple.
- **Cons**: cannot express split postings.
- **Why not**: gateway fees must never reduce the principal credited to a member.

### Signed amounts
- **Pros**: one column to sum.
- **Why not**: a sign bug looks like a valid posting; `side` plus a positive amount makes it visible.

### One ledger account per member or loan
- **Pros**: direct balances.
- **Why not**: thousands of accounts and harder reporting; dimensions give the same answers.

### Cached balance columns
- **Pros**: faster reads.
- **Why not**: drift risk with no need at this volume. The integrity view would guard a cache if one is ever added.

## Consequences

### Positive
- Every rupee is traceable to a balanced, immutable entry and its source document.
- Duplicate postings are impossible at the database level.

### Negative
- Reports aggregate journal lines and need careful indexes.
- Members see balances only through purpose-built functions.

### Risks
- The table owner (`postgres`) can disable triggers. Mitigation: restrict dashboard and database-password access, enable pgaudit, keep off-site exports.

## Blocked on

Chart of accounts, the accounting treatment of contributions and waivers, and period-close procedure ([A1–A4](../OPEN-QUESTIONS.md#accounting), [L2](../OPEN-QUESTIONS.md#legal-and-compliance)). Phase 2 seeds the provisional chart above, marked draft.
