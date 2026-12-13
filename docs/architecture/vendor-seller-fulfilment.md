# Vendor seller fulfilment

[Profile-confirmed cargo readiness](profile-confirmed-readiness.md) derives saved physical totals after explicit Seller confirmation, with shipment-only edits, atomic assigned-capacity checks and separate Driver measurement provenance. Legacy measured readiness remains available; physical packages have no invented legacy-equivalent conversion. Migrations183–185 are applied; independent Rohan/hosted acceptance remains separate.

Implementation: [seller card](https://trello.com/c/kC9gFjko). Lakshay implements the complete slice; Rohan independently tests matching artifacts. Hosted acceptance remains deferred until 13 December 2026.

## Entry point and business boundary

`/orders/[id]` contains the shared per-consignment **Prepare & hand over cargo** panel: saved packing review, explicit staging confirmation and Driver pickup PIN. `/orders/[id]/fulfilment#cargo-:id` retains buyer receipt, seller-managed delivery, contacts and documents; its Seller pickup link targets `/orders/:id#pickup-:consignmentId` and does not issue a competing PIN. Seller controls require SELLER capability and an exact selected-business match; Buyer receipt requires BUYER capability and the actual buyer business, independently of presentation mode. Current reads are actor/business/order/consignment scoped. The API separately checks membership/capability and RLS. See [inline pickup policy and timing](vendor-inline-pickup.md).

A pooled order does not make all its consignments picked up when its aggregate status advances. The adapter preserves each cargo's backend status, cold-chain/hazard/body/longest-package requirements and its own seller-dispatch record. An order-level dispatch is attached only when its consignment ID matches.

## Seller loading bay

1. PENDING cargo first needs its saved packing declaration. The order editor selects only profiles linked to each item's listing, pre-selects its current default, and saves exact booked quantities with those linked versions. Profile creation/attachment happens in Listings, including legacy repairs; no private-library or ad-hoc order profile is substituted. Saving the selected plan remains separate from measured staging and never silently overwrites booked history. No package measurements are inferred.
2. Enter actual weight, volume, package count and package equivalents. Declare refrigeration and hazardous-cargo requirements explicitly; retain known body/longest-package requirements. React Hook Form and Zod validate positive measurements and integer package count.
3. Confirm actual staging at the exact booked pickup gate. POST `/consignments/:id/ready` sends these measurements, without changing the origin or inventing a location from its label. Gate corrections use the separately approved pre-handover Gate reviews workflow.
4. The server checks assigned vehicle suitability and per-leg loads. It returns actual cargo readiness; the client reloads the order. Rejections and uncertain outcomes remain visible.

Carrier pickup is separate from seller-managed delivery. GET `/consignments/:id/pickup-code-readiness` controls on-site issuance. Cargo readiness alone does not prove accepted freight, bank credit or Driver assignment. Only an eligible server result enables POST `/pickup-code`. Its six-digit code lasts at most five minutes and reissue is limited to once a minute. Codes stay in component memory, never Query cache or browser storage. Workspace/consignment/version changes discard them; an error or expired code cannot authorize pickup. The Driver independently verifies the code and performs the physical pickup workflow.

## Seller-managed carriage

The screen reads the business setting and current membership. Only an owner can enable/disable self-dispatch; an existing enabled business may execute the seller route subject to server membership checks. Enter actual registration, Driver name and phone, with explicit acknowledgement that an unclaimed Fleet request will be cancelled. Ten-digit Indian mobile input normalizes to E.164. This does not verify RC/DL, create a VT Driver account or imply GPS tracking.

POST `/consignments/:id/self-dispatch` requires this cargo to be READY with `is_cargo_ready=true`, a released uncancelled order, the enabled setting, no Fleet trip and no claimed request. Other sellers can dispatch READY cargo after a sibling advances the aggregate to IN_TRANSIT or DELIVERY_PENDING_CONFIRMATION. Locks follow order then consignment; the setting and credit are locked before cancellation/creation.

The credit guard accepts this seller's full GOODS instruction only when PAYEE_CONFIRMED, paid by the order buyer to this seller, with the current goods amount and a pre-release order version. Payer claims, wrong parties/amounts, disputed, reversed/voided-only or unreleased instructions fail. This is a payee assertion of bank credit, not automatic bank settlement. Existing simulated ADVANCE records remain a separately identified legacy compatibility path only when no GOODS instruction history exists. No payment is fabricated by the fulfilment screen.

An actual proof reference and receiver name are submitted through `/self-dispatch/submit-delivery`. Submission moves only to DELIVERY_PENDING_CONFIRMATION; it cannot declare the buyer received cargo. Cancelled/non-transit cargo cannot submit proof. The buyer sees the seller-declared provenance, requests a resource-bound email action challenge, verifies it, then confirms the exact consignment. Production requires that verified, unexpired, unconsumed challenge bound to actor, action and current cargo version. The order becomes DELIVERED only when no active undelivered cargo remains; cancelled cargo is excluded.

## Carrier PIN receipt and seller-managed consent

Complete Driver quantities, both photos and measurement reviews precede the exact Buyer PIN. Successful assigned-Driver verification is final receipt for that consignment/drop, without an extra email action, checkbox or confirmation button. Buyer sees identity/destination and the sharing consequence before issue, then refreshes persisted completion. Earlier verified-pending rows require reviewed reconciliation. See [current architecture](delivery-pin-final-receipt.md).

Order Details and fulfilment reuse ConsignmentFulfilment with separate carrier and seller-managed receipt components. Self-dispatch retains explicit proof review, Buyer email confirmation and consent. Carrier confirm-delivery URLs only read already-delivered state and cannot mutate pending/unverified receipt.

## Retry and secret handling

Writes use a synchronous duplicate-submit lock and stable idempotency key for identical retryable payloads. An ambiguous failure triggers an authoritative order read; failed readback blocks further writes until a successful refresh. A confirmed write plus readback releases the key for a later legitimate setting change. No local status is treated as server success. A verified email challenge survives a failed final confirmation retry without attempting to verify the consumed OTP step twice. Workspace changes stop the next write in a multi-step operation. Email and handoff codes expire in memory; they are never included in public QA evidence.

## Verification boundary

[Local evidence](../testing/vendor-seller-fulfilment-2026-12-11.md) distinguishes controlled component/browser fixtures from rollback-only real PostgreSQL/RLS HTTP acceptance. The latter uses synthetic ledger rows and a preverified challenge fixture; it does not move bank funds or prove real SMTP delivery. Rohan's matching-build, signed-in seller/Driver/buyer acceptance and hosted verification remain separate. No schema migration is introduced by this slice.

The subsequent [listing-owned packing foundation and Vendor editor](../api/listing-packing-handoff.md) initialize new booking plans from linked default versions. The listing/profile and select-only order clients are implemented; migration 168 and matching API/listing/upfront clients remain a coordinated deployment and acceptance gate. Review/selecting another linked pack is separate from final measured staging; a profile from an unrelated lot is not a valid adjustment. Existing older hosted artifacts do not gain this behavior from a repository merge.
