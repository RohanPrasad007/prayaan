# Vendor direct-bank workflow

Implementation card: https://trello.com/c/CrPPYZ8a. API contract: [direct-bank handoff](../api/direct-bank-payment-handoff.md). Product decision: [ADR0009](../decisions/0009-direct-bank-payment-record.md).

## What the client records

VT does not receive, hold or move money. The payer transfers directly from its bank to each Seller or the bound carrier. VT records its own instructions and the parties' authenticated statements. A typed UTR or uploaded receipt is not bank verification. No bank-app deep link or automatic statement reconciliation is implemented.

Profile exposes owner-only beneficiary configuration/replacement with legal holder, account number and IFSC. Existing digits are masked in the form, a replacement requires re-entry and explicit consent, and every write pins the last observed beneficiary version (zero for initial setup). Changed/background revisions block the old draft. The API encrypts the account number with the existing stable BANK_DETAILS_ENCRYPTION_KEY; the client never receives that key.

Order detail and fulfilment expose one panel per authorized cargo under the selected business. Goods go to that cargo's Seller; freight goes to its actual accepted carrier. A multi-seller order is never represented as one goods transfer. Instruction reads include consignmentId and are filtered by businessId; a user owning two parties sees only the selected business's party instructions. Private bank records require a participating business owner; members see no bank record, read request or mutation controls. Bank data, signed URLs and files are held in memory, with zero inactive Query retention and no raw financial values in retry storage.

## Booking, price consent and release

Standard checkout has a separate Open direct bank checkout path. It creates/reopens the same PLACED order using the existing booking retry contract, rechecks the saved total and requires renewed approval after a change. It records no simulated advance and preserves the booking-attempt receipt until server-confirmed bank release. Accepted offers/RFQs already open their own order; they use the same Order panel.

For a placed order, the Buyer owner first approves the displayed exact order version, total and all current freight estimate IDs. The existing accept-freight endpoint now accepts optional expectedOrderVersion/expectedTotalMinor guards; the bank UI always sends them. A stale version/total fails under the order lock. Acceptance is price consent, creates no payment and leaves the order PLACED. Every current cargo must have complete accepted freight before new upfront-schedule GOODS instructions. Approve prices before transferring: a later commercial revision cannot silently reuse old money records.

Then request the current GOODS or FREIGHT instruction, inspect reference/amount/currency/payee/beneficiary version and independently verify beneficiary details outside the displayed instruction. The payer records that check before claiming an actual transfer. An unbound platform tariff has no carrier bank account and cannot generate a FREIGHT instruction. The existing approved release rule may release after all Seller goods credit and accepted unbound platform freight; after the carrier is bound, the Buyer can request its freight instruction on the active released order before that cargo’s pickup. This requires matching full Seller bank credit and no LOAD/consumed pickup handoff; closed/transit cargo and new post-release GOODS instructions remain blocked. No route or post-handover commercial policy is broadened.

Each instruction shows:

- INSTRUCTED / ACKNOWLEDGED: no transfer reported.
- PAYER_CLAIMED: payer report only, never Paid.
- PAYEE_CONFIRMED: payee asserts matching statement credit; VT did not inspect the bank.
- DISPUTED: paid indication frozen; only the reporting business can withdraw its dispute.
- REVERSED / VOIDED: do not treat the historical record as a new transfer instruction.

Claim/credit forms use exact decimal-to-paise conversion, actual UTR, nonfuture local bank time and renewed explicit attestation after edits. Credit confirmation requires the matching claimed UTR and exact instruction amount. Owners can dispute, withdraw their own business dispute or report a payee reversal, with private event history.

The Buyer owner explicitly requests order release. Only the API's current full-credit/order/quote/charge checks can release it; the frontend never infers release from a payer claim. A successful receipt clears the original checkout attempt and refreshes the order. Existing pickup credit checks continue to reject later disputes/reversals. Real settlement is never inferred from the browser result.

## Private receipts and recovery

An optional PDF/JPEG/PNG up to10MiB is attached to a claim only after signed upload succeeds. Upload intent is retained across a failed file transfer; the UI locks claim submission while the chosen file is unfinished. Upload/download uses canonical VT Storage, instruction-bound paths, credentials omitted and redirects refused. Download first uses the authenticated API; temporary object URLs are revoked on replacement/unmount. A receipt is supporting payer evidence, not bank-credit proof.

Reads and forms are keyed by viewer/business/order/cargo, with authoritative readback after writes and explicit refresh after uncertain outcomes. Idempotency scope includes actual account identity/email, business, endpoint and exact body; only a SHA-256 digest and opaque retry key are stored. Unknown outcomes keep that key across reload. Business/account changes during hashing stop transmission, and an old successful response cannot chain into another scope's readback/write. There is no automatic retry that initiates another transfer.

No new dependency, environment variable, database migration or hosted deployment is introduced. The existing encryption key and current canonical171 schema are required. Real-bank acceptance is unavailable; independent browser/device acceptance belongs to Rohan's QA handoff. Hosted verification remains deferred to13December2026. [Dated checks](../testing/vendor-direct-bank-2026-12-11.md) distinguish controlled fixtures from actual bank evidence.
