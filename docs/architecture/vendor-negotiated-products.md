# Complete negotiated product terms

[Trade Chat messenger restoration](trade-chat-messenger-layout.md) restores viewport-constrained conversations/messages, a visible composer/action area, scoped per-thread drafts and optional details while preserving current green styling, complete negotiated terms, revision safeguards and checkout rules. Independent hosted/device QA remains separate.

Implementation card: https://trello.com/c/I1MW67Y1. Offer threads are distinct from RFQs; the RFQ workstream is https://trello.com/c/9fsVsqP8. See [contract](../api/negotiated-products-handoff.md) and [verification](../testing/vendor-negotiated-products-2026-12-11.md).

## Identity and immutable revisions

Trade Chat models every product in each terms version using lot identity, quantity, exact paise unit price and line total, sale unit and source. Current proposing business, version, deadline and explicit state determine which participant may respond. Unknown states, malformed/missing product terms and unavailable reads remain read-only. OPEN/COUNTERED deadlines expire actionable terms; acceptance itself does not expire merely because the proposal's deadline later passes. DRAFT, REJECTED and WITHDRAWN remain distinct.

The API now writes actual lot title and `unitCode` into new version JSON snapshots on create/counter, without adding columns. Acceptance and new conversion reject absent historical unit snapshots or changed physical units. Legacy terms with missing immutable units must be explicitly renegotiated; current listing labels cannot prove an older sale unit. No total-as-unit-price, quantity-one, MT or latest-version substitution repairs missing data. The participant feed and detail include `termsVersionId`, so the list cannot misidentify an unrelated latest snapshot as accepted.

The accepted summary resolves `accepted_version_id` exactly. Every line retains its own unit and amount; mixed-unit quantities are never summed as one quantity. History shows all returned revisions and explicitly identifies legacy current-listing labels. The original listing asking price is unavailable unless a genuine asking-price source exists; a negotiated aggregate is never presented as that price.

## Counter and response

The RHF/Zod counter form initializes all intended lines. Unit and lot identities are read-only, every quantity/price is validated, and the full item array is sent even when only the second product changes. Paise and four-decimal quantities use integer arithmetic. No row is silently dropped or replaced by the anchor. A background revision/proposer/state change blocks the unsaved draft until explicit close/refresh; it is never rebased silently.

New response clients send `expectedVersion` for ACCEPT, REJECT and COUNTEROFFER. The server checks it under the existing offer lock after membership/actor validation. The optional field preserves compatibility with older clients; the current UI requires a known version and pins confirmation. Duplicate taps are guarded synchronously and errors retain the draft. A failed or ambiguous response causes authoritative readback, not optimistic local acceptance or automatic repost.

## Withdrawal rollout

An audit found a mismatch between the API's current-proposer check and the old database trigger's seller-only withdrawal branch. Applied migration `20261211017100_offer_proposer_withdrawal.sql` permits only the current proposer to withdraw unaccepted DRAFT/OPEN/COUNTERED terms, retaining all existing identity, amount, version and accepted-state guards. It grants no new role or membership. For an incompatible old schema, the specific trigger rejection becomes `503 SCHEMA_MIGRATION_REQUIRED` with no changed terms rather than a misleading generic 500. Seller draft withdrawal already works under the existing guard.

Migration171 is now shared-applied under the [reviewed rollout](../operations/migration-rollout-2026-12-11.md). Earlier rollback compilation and failed SET ROLE checks remain dated evidence, not post-deployment authorization proof. Independent proposer/other-party/accepted-state QA still requires the matching API.

## Conversion, payment and documents

Accepted agreements use the existing saved delivery-gate confirmation and direct priced-order path. Existing orders are read back before conversion; ambiguous retries reopen the same order without changing stock or historical destination. Legacy cart handoff now preserves every accepted item and version ID with unique row IDs; unsupported unsafe numeric amounts must use direct agreement checkout. It does not invent current stock/MOQ or a new accepted offer. The direct route remains preferred.

Payment status, order state and receipt amount/reference come from the API. Only a matching server simulation success is recognized as simulated advance, and cancelled orders cannot be promoted. Unpaid, created, failed and cancelled states remain explicit. No browser flag, fabricated system message, trust account, escrow custody or bank-settlement guarantee is displayed. The commercial terms note is explicitly a trade record, not an issuer tax invoice or official document; actual documents remain in the order packet.

## Refresh and isolation

Viewer/business-scoped inbox Queries refresh on focus/reconnect and reconcile every 30 seconds, including empty inboxes. The selected thread uses private Realtime as invalidation only, with fallback polling and API readback. Session, business or conversation changes unmount drafts, confirmations, checkout and in-flight callbacks. Optional order-summary failures have a separate retry and cannot fabricate payment status. No new credentials, env variables or dependencies are required.
