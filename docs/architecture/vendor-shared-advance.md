# Shared Vendor simulated-advance review

Implementation: [Vendor shared advance](https://trello.com/c/vKjyawMS). Independent [Rohan QA](https://trello.com/c/steWvtg6) remains in Review. [Verification](../testing/vendor-shared-advance-2026-12-12.md) distinguishes controlled local journeys from hosted acceptance.

Checkout and the Buyer’s existing Order Details use `features/payments/components/advance-review-dialog.tsx`. The component owns presentation, explicit UPI/NEFT/RTGS selection, approval, dialog focus and a submission lock. Opening, selecting, cancelling, Escape, outside close, focus and refresh never submit a payment. Closing/reopening clears method and approval. The final button names the exact due amount and chosen demo method. No gateway, credentials or bank transfer is invoked.

The shared summary validates decimal-string paise and formats through the existing BigInt formatter. It shows goods, freight, total, authoritative advance due and scheduled remainder (total minus due). Missing or inconsistent values block submission rather than becoming zero. Historical orders retain the API’s due amount and schedule; the UI does not recompute them as 20%. The existing upfront pricing formula and freight acceptance policy are unchanged.

Approval binds user/business/order or checkout scope, payment mode, selected method and the readiness fingerprint: order version/status/schedule, goods/freight/total/due and current quote identities. Changed terms invalidate consent; an unsuccessful final action requires renewed approval. The adapters read current no-store readiness immediately before submission. Existing upfront `currentCheckoutConsent` sends exact version, total and quote IDs. Changed prices and 409 errors remain explicit; there is no background payment retry.

## Entry-point adapters

- Checkout retains destination/receiver, packing, expiry, Buyer and negotiated-cart guards. It creates or recovers one cart order and checks its readiness. Pending order identity survives failures; a scope change cannot redirect the attempt into another cart/gate. Actor/email/business remount and committed scope/lifetime guards retire late responses.
- Order Details refreshes freight/readiness when opening and again before confirming. It pays only its existing order. Actor/business/order keys and lifetime guards protect query, payment and follow-up refresh. Sellers and foreign active businesses do not mount the Buyer freight/payment panel.
- Each adapter freezes the original method, consent and readiness while the outcome is uncertain. The dialog locks that method and makes retry explicit. The existing payment service retains its body-bound persistent idempotency key and authorized receipt reconciliation. A definite 4xx releases the method for a newly approved attempt; an uncertain failure preserves the original request. A later readiness read is required even when reconciling.
- A confirmed receipt is retained separately from downstream UI/checkout cleanup. If cleanup or status refresh fails, the next action only refreshes the confirmed result; it never submits another advance. `SUCCEEDED_DEMO`, receipt ID/reference, amount, method and purpose must match the API response before success is accepted. Exact receipt paise are retained as `amountMinor`.

The advance API service rejects missing/unsupported methods; it cannot silently substitute UPI. Backend order ownership, Buyer capability, payment timing, already-paid and direct-bank conflict checks remain authoritative, including across reloads/tabs. The client’s unknown-outcome lock is not a replacement for those checks.

## Direct bank and release scope

Checkout’s direct-bank branch uses the common review presentation in bank mode, with its distinct explicit terms and no demo method selector. Confirmation only creates/reopens the saved order; it does not simulate an advance, clear its checkout recovery record or satisfy full required payee-confirmed bank credit. Existing instructions, evidence, cancellation and later balance workflows are unchanged.

This slice changes Vendor UI/service validation only. No migration, API/OpenAPI contract, environment variable, dependency, real payment or shared database rewrite is required. Vercel activation remains deferred to 13 December 2026. Independent QA must use the matching build and record actual receipt/scope evidence before claiming hosted acceptance.
