# Buyer PIN is the final carrier receipt

[Decision](../decisions/0019-buyer-pin-final-receipt.md) · [implementation card](https://trello.com/c/35AxuAPE) · [verification](../testing/delivery-pin-final-receipt-2026-12-13.md).

## Exact delivery flow

Driver saves the exact consignment/drop quantities, unloading photo and signed delivery proof, with required reviews resolved. The actual Buyer sees its identity, destination and consignment before issuing a PIN. Issuing/displaying it does nothing to delivery status. Sharing it is consent to receive the recorded goods; successful assigned-Driver server verification atomically records final receipt. There is no subsequent Buyer email code, receipt checkbox or confirmation button for carrier deliveries. Payment, disputes, official documents and pickup-shortage review remain independent.

Each different consignment/Buyer needs its own PIN. A split consignment uses a separate PIN for each allocated gate. A partial drop completes only that gate; the parent closes only after all approved allocations, signed drop receipts and existing shortage/balance reconciliation pass. Completed history and booked gate/quantity identities remain protected. This decision does not approve a new arrival/GPS policy or resolve the separate reported account/PIN attribution and physical-arrival investigation.

## Transaction, evidence and permissions

The whole-trip single-cargo and exact-consignment verification routes share routes/delivery-pin.ts. Whole-trip writes remain rejected for pooled/split trips. The code binds trip, exact cargo, current assigned Driver and exact prepared READY proof, rechecks quantity readiness, expiry and maximum attempts, and preserves failed-attempt accounting. A bad PIN commits only its attempt counter. Failed proof/state/authorization/finalization rolls back code consumption and every delivery side effect.

Migration 196 adds private app.delivery_pin_receipts and the narrowly guarded app.finalize_delivery_pin function. The runtime has SELECT only on the receipt table; it gets no general Buyer/order/resource mutation grant. Normal finalization requires a consumed, non-revoked PIN from this transaction, the actual Buyer issuer, assigned Driver, current proof/readiness and unresolved-review/stop-order checks. It writes the immutable receipt witness, physical pooled stop completion, consignment status, order aggregation and exactly-once outbox/audit effects in that same transaction. The split parent trigger now requires that transaction's receipt witness instead of an email action; every-drop, conservation and historical immutability guards remain.

Audit retains the Buyer PIN issuer and separately records the verifying Driver/user, evidence, PIN verification time and receipt method BUYER_PIN. It does not claim a later Buyer action occurred. CONSIGNMENT_DELIVERED and E_POD_GENERATION_REQUESTED are queued once per completed consignment. The trip closes, assignment completes and Driver/reservations release only after every trip cargo obligation is delivered; preparing or issuing a receipt never releases them early. Accepted prices and payment rows are untouched.

A retry of the same verified PIN/Driver/proof returns the persisted completed result without another stop, receipt, audit, email/e-POD job or resource transition, even after PIN expiry or assignment completion. Foreign proof/Driver/PIN combinations fail. Old verified-but-pending receipts cannot silently enter this fresh-PIN path.

## Clients and compatibility

Vendor uses separate CarrierBuyerReceipt and SellerBuyerReceipt components. Carrier surfaces show the exact Buyer/destination/cargo/trip, explain the consequence before sharing, keep private PIN expiry/account/business/resource guards and refresh authoritative completion. An earlier verified pending receipt shows review-required guidance, not another PIN/email action. Seller-managed self-dispatch keeps its existing proof, Buyer email action and explicit receipt consent; no PIN-free auto-completion was invented for it. Login and unrelated sensitive-action OTPs are unchanged.

Driver accepts completion only from the exact server receipt identity/status/proof. API-backed verification records the server receipt ID/time, not a fabricated local completion. Pooled, legacy OTP, evidence, split and summary entry points restore completed state without another upload/PIN, clearly identify the next Buyer and distinguish historical verified-pending review from delivery complete. English/Hindi copy follows the same policy.

Existing carrier POST confirm-delivery URLs are compatibility reads only: an authorized Buyer can read an already delivered result; a pending/unverified resource returns DELIVERY_PIN_REQUIRED with no mutation. Carrier CONFIRM_DELIVERY email challenges are refused. Successful verification returns exact trip/consignment IDs, consignmentStatus/status DELIVERED, current tripStatus, codeVerified:true, buyerSignoffRequired:false, receiptId, proofOfDeliveryId, receivedAt and replayed. Split receipt responses include drop identity, persisted trip version/status, deliveryComplete:true, buyerConfirmationRequired:false and any legacy-reconciliation indication.

## Historical reconciliation

Run `npm run receipts:reconcile -- --report ../output/delivery-pin-legacy-dry-run.json` for a read-only inventory. It includes only consumed, non-revoked PINs whose exact cargo is still pending, including a legacy unscoped handoff only when the trip has one cargo. It omits PIN hashes/secrets, contact details and precise location. Every candidate is excluded from automatic completion by default. The shared report and actual counts are in the verification record; zero pending rows does not resolve disputed already-delivered history.

Apply requires `--apply --reviews <private-review.json>` with a verified super-admin actor, explicit exclusion IDs and at most 50 individually reviewed records. Each review supplies exact trip/cargo/handoff, expected versions and evidence, a substantive reason/evidence reference, reviewed:true and disputed:false. Explicitly excluded records, open trip exceptions and legacy Changodar candidates stop the CLI pending the separate record-level investigation. The guarded database function independently checks super-admin review, freshness/identity and proof; ordinary Driver/Buyer calls cannot reconcile. Selected repairs run in one transaction and are repeatable without duplicate effects. Original PIN verification time/proof remains; reconciliation records reviewer/reason and separate finalization time. There is no blind bulk migration, no overwrite of old delivery/payment history and no attempt to invent arrival evidence.

## Rollout

Apply migration 196 before paired API/Vendor/Driver releases. Fleet/Admin read persisted delivery state normally. No new dependency, service or env/secret handoff. Deploy the API before using the updated Driver completion contract. Older carrier confirmation callers cannot bypass the PIN through an email challenge. Keep the receipt guard and completed history on rollback; fix forward rather than reverting deliveries or payment data. Hosted activation, actual SMTP/device/live-account acceptance and the separate attribution/arrival investigation remain distinct from controlled test evidence.
