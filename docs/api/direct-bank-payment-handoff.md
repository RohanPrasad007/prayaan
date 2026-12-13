# Direct bank payment record API handoff

**Vendor integration:** [Profile, checkout and order/fulfilment bank controls](../architecture/vendor-direct-bank.md) are implemented with pinned beneficiary/price consent, selected-business records, private receipts and explicit payee-credit/release. Fleet payee UI and independent real-bank acceptance remain separate. New upfront orders accept all freight prices before GOODS instructions. `POST /orders/:id/accept-freight` accepts optional `expectedOrderVersion` and `expectedTotalMinor`; the new bank UI always supplies both. An active released bank order can obtain bound-carrier FREIGHT instructions before LOAD/consumed pickup handoff, with current confirmed Seller credit; no new post-release GOODS instruction or post-handover issuance is allowed. See [verification](../testing/vendor-direct-bank-2026-12-11.md).

**Status:** The API records actions around direct NEFT/RTGS transfers. It does not move money or independently verify bank settlement. The connected API and database tests use synthetic transfers; Vendor controls are implemented; Fleet payee UI and a controlled real-bank acceptance pass remain separate release gates.

## Preconditions

- Set `BANK_DETAILS_ENCRYPTION_KEY` to 32 random bytes encoded as 64 hexadecimal characters on every API instance. Keep one stable key for existing encrypted records; plan and test key rotation before changing it. Never put the value in Git or client environment variables.
- Migrations `20261207013300_direct_bank_payment_records.sql` and `20261207013400_direct_bank_pickup_gate.sql` are applied to the guarded `vt-staging` database. They create append-only beneficiary versions and payment events, party-scoped row security, and the pickup credit check. Apply them to any other deployment before deploying this API.
- The beneficiary business owner provides its legal account holder, account number and IFSC through `PUT /api/v1/businesses/{businessId}/bank-beneficiary` with an `Idempotency-Key`. GET is owner-only. The Vendor client pins `expectedVersion` (zero for initial setup); a stale version returns `409 BANK_BENEFICIARY_CHANGED`. The API encrypts the account number and keeps only its last four digits in clear. A bank-detail change voids unclaimed instructions; unresolved claims and disputes must be reconciled first.

## First-release sequence

1. Approve every current freight price before generating new upfront-schedule GOODS instructions. This changes no payment/release state. Then the buyer owner calls `POST /api/v1/consignments/{id}/bank-instructions` with `{"purpose":"GOODS"}` or `FREIGHT` and an `Idempotency-Key`. Goods amount is derived from the order lines for that seller. Freight needs an accepted carrier quote and is payable directly to that carrier. The response is `INSTRUCTED`. A multi-seller order needs a separate goods instruction for each seller.
2. Both parties can read the instruction. `GET /consignments/:id/bank-instructions?businessId=...` filters to the selected active business; each entry includes `consignmentId`. The payer must independently verify new or changed bank details outside the displayed instruction and call `/acknowledge-beneficiary` with the method and note. This is an attestation by the payer, not VT bank verification.
3. The payer transfers funds in its bank's own surface, optionally uploads a receipt via `/receipt-upload-intents`, and calls `/claim` with UTR, amount and timestamp. The API requires the exact instructed amount and returns `PAYER_CLAIMED`. A UTR or receipt never means paid.
4. The payee checks its own bank statement and calls `/confirm-credit` with the same UTR, exact credited amount, credit time, `statementChecked:true` and a note. Only that authenticated payee owner can make `PAYEE_CONFIRMED`. VT has not independently inspected the bank.
5. Either party can dispute and freeze the paid indication. The client sends the selected `businessId` for dispute/withdrawal so a dual-owner account cannot silently act as another business. The reporting business owner may withdraw its own dispute, restoring the exact prior state. A confirmed credit reported reversed by the payee becomes `REVERSED`. History is visible through `/bank-instructions/{id}/events`.
6. The buyer owner calls `POST /api/v1/orders/{orderId}/bank-release` with a unique `Idempotency-Key` after every active seller and carrier has confirmed the exact full credit for the current order and accepted quote. The server confirms the placed order and creates transport requests in one transaction. Claims, disputes, reversals, changed invoice or quote revisions, missing carrier quotes and unallocated charges cannot release it. Partial or credit-term release needs a separately approved rule.
7. Before seller pickup-code issuance, Driver pickup, loading and departure, the server locks and rechecks current direct-bank instructions. A later dispute or reversal blocks those steps. An already departed trip is not automatically cancelled; staff must handle the financial exception with the parties.

Every mutation requires a unique `Idempotency-Key` header of 8–120 characters. Replays of a successful request return the saved response; a changed request with the same key is rejected. The connected suite covers the main authenticated lifecycle, private receipt upload/read, duplicate UTR, unauthorized confirmation, order release and reversal with disposable fixtures. Concurrency and real-bank acceptance require separate controlled checks.

## Client copy and release boundary

Vendor and Fleet clients should show the payer/payee, invoice or quote revision, beneficiary version, amount and explicit status. Use “Transfer in your bank app,” “Payer reported transfer,” and “Payee confirmed bank credit.” Do not say “VT received payment” or “Bank verified” and do not release a payment-dependent action on `PAYER_CLAIMED`. The direct-bank release is separate from demo checkout. Existing demo payment endpoints remain for older journeys and must not be described as live bank settlement. Client acceptance and a controlled transfer between authorized accounts remain release blockers.

The [endpoint reference](endpoint-reference.md) and generated [OpenAPI contract](openapi.yaml) define request/response fields. Product rules are in [ADR 0009](../decisions/0009-direct-bank-payment-record.md).

## Platform-priced open-pool exception

The carrier-quote sequence above remains supported. Migrations 154–155 also
support accepted `PLATFORM_TARIFF` prices before a winning carrier is known.
Release can proceed with the required seller credit and accepted unbound
platform price; it cannot require transfer to an unknown carrier. Once bound,
carrier credit must match that accepted freight snapshot for payment-dependent
gates. Recheck instruction/release responses rather than inventing bank details
or bypassing credit checks. See `apps/api/src/direct-bank-release.ts` and the
[current pilot](../domain/pooled-freight.md). Bank records remain attestations.

Seller self-dispatch now also accepts the released order's current payee-confirmed full GOODS credit for that exact seller and buyer. A payer claim, amount/party mismatch, unreleased revision, dispute or reversed/voided-only instruction cannot authorize dispatch, even when a historical simulated advance exists. This records payee assertion, not automatic bank settlement. See [fulfilment](../architecture/vendor-seller-fulfilment.md).
