# ADR-0005: Payment-provider adapter

**Date**: 2026-12-24
**Status**: accepted
**Deciders**: Project owner (accepted 2026-12-24); drafted with the architect and database-reviewer agents

## Context

Members repay installments through UPI, bank transfer, NEFT, IMPS or an authorized gateway (spec section 6). The backend must verify provider responses and webhook signatures, prevent duplicate payments, and never trust frontend confirmations. The society has not chosen a provider; candidates include Razorpay, Cashfree, PhonePe PG and Paytm, and a provider may decline or delay onboarding a society that collects loan repayments. Offline payments recorded by finance officers must also work. No fake success responses are allowed outside tests.

## Decision

A provider-agnostic TypeScript interface in the Edge Functions: `createOrder(intent)`, `verifyWebhook(rawBody, headers)`, `fetchPayment(id)`, `refund(paymentId, amount)`, `fetchSettlements(date)`. One implementation per provider; none is enabled until the society chooses one. Until then the online "Pay" action is shown as unavailable and offline recording is the only path. A fake adapter exists only in test code.

Flow and guarantees:

1. RPC `create_payment_intent` fixes the amount server-side, stores a client idempotency key (unique per member) and returns the intent.
2. `create-payment-order` creates the provider order; checkout is provider-hosted, so the platform never sees UPI PINs, card numbers or bank passwords.
3. `payment-webhook` verifies the signature on the raw body, stores the event with unique `(provider, provider_event_id)` and commits; unverified requests are rejected and only a hash is logged.
4. A separate transaction (`apply_payment`) re-fetches the payment from the provider, matches amount, currency and order, inserts the payment with unique `(provider, provider_payment_id)`, allocates, posts to the ledger with key `pay:{provider}:{payment_id}:capture`, issues the receipt and queues the notification atomically. A duplicate of an event that was stored but not processed is still processed; amount mismatches go to an exceptions queue.
5. A poller fetches missed events. Frontend callbacks only trigger a server-side check, and the "payment success" screen reads server state, showing "Pending" until verification lands.

Payment intent states, enforced by trigger: `initiated → pending → successful | failed`, `failed → successful` for a verified late capture, `successful → reversed`. "Reconciled" is an attribute (`reconciled_at`, `settlement_ref`), not a state, so it cannot hide a success or reversal. Offline payments are created by a finance or collection officer as pending and posted only when a different finance officer approves them.

## Alternatives Considered

### Hard-code one provider's SDK
- **Pros**: faster first integration.
- **Why not**: the provider is undecided and onboarding may fail; switching would mean rework across payment code.

### Direct UPI intent without a provider
- **Pros**: no gateway fees.
- **Cons**: no verified callback; confirmation depends on bank-statement matching.
- **Why not**: cannot meet "backend verifies the provider response". It can be treated as an offline method with maker-checker if the society wants it.

### Trust the client's success callback
- **Why not**: forbidden by the spec.

## Consequences

### Positive
- Provider choice and change are isolated to one adapter.
- Exactly-once posting holds even when webhooks arrive twice at the same moment.

### Negative
- Phase 9 can be built and tested but not completed end to end without sandbox credentials.

### Risks
- Provider onboarding refused or slow. Mitigation: apply to two providers in parallel and keep offline recording a first-class path.

## Blocked on

Provider choice and sandbox credentials, who pays gateway charges, cash limits ([V1](../OPEN-QUESTIONS.md#accounts-and-vendors), [S11](../OPEN-QUESTIONS.md#society-policy), [L4](../OPEN-QUESTIONS.md#legal-and-compliance)).
