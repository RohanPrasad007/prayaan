# 0013: Commodity weight tolerance and assessment

Status: Implemented API and database contract; operational acceptance pending.

## Decision

Each consignment starts without a tolerance. A buyer or seller business owner proposes a tolerance in basis points for the single commodity in that consignment. Both business owners must approve the same immutable version. Only then does it become active; a newer jointly approved version supersedes it. Delivered and cancelled consignments cannot receive a new proposal.

Loading compares driver-reported net weight with the consignment's ordered/confirmed weight. Unloading compares with the recorded loaded weight. Assessments retain the signed difference, percentage when the baseline is nonzero, policy version, and measurement provenance. Gross and tare are optional together and must reconcile to net. A reported measurement is not a certified scale reading.

The approved [11 December actual-loaded handover card](https://trello.com/c/6Gmnqz1H) separates pickup shortage review from transit accounting. UNLOAD uses actual loaded item counts, weight **and packages**, even while LOAD remains `REVIEW_REQUIRED`. Exact receipt of 10 loaded from 20 ordered can proceed to receiver OTP with all other proof/authorization checks satisfied; unloading 8 of those 10 remains under review. The original pickup event/note/assessment stays visible to Fleet, Buyer and Seller and is never implicitly resolved. Migration 170 changes the boolean receipt projection to permit that retained LOAD review while requiring recorded/resolved UNLOAD and complete proof. Pickup/departure safety gates, approved tolerances, commercial adjustments and final Buyer sign-off are unchanged. [Local evidence](../testing/unload-variance-2026-12-11.md) is separate from coordinated deployment/Android QA.

An exact weight can be recorded without a policy. Any nonzero difference with no approved policy requires fleet review. A difference inside an active tolerance can be recorded if packages and order-line quantities also match. Differences above tolerance or in packages/items require fleet review. A zero baseline cannot produce a percentage or automatic acceptance.

Ordinary load events and assessments are immutable. [ADR 0015](0015-two-order-platform-priced-pooling.md) records the implemented online UNLOAD correction exception before handover preparation, with revision checks and retained previous values. The existing fleet resolution event records the operational decision; commercial order amounts are never changed by this assessment. Buyer or seller owners may propose a signed INR adjustment against a measured nonzero variance. The proposing side signs first; the other owner must approve the exact proposal before it is confirmed. Either side may dispute a pending or confirmed agreement, and a replacement proposal receives a new version. The audit preserves proposal, approval, confirmation, dispute, and supersession events. This agreement records commercial intent only: it does not move money, amend the order total, or imply settlement. No default commodity tolerance, inferred adjustment, or silent order rewrite is permitted.

## Acceptance still required

The [Vendor weight-review client](../architecture/vendor-weight-variance.md) now connects explicit policy proposal/counterpart consent, ordered/loading and loaded/unloading evidence references, signed adjustment approval/dispute and retained audit. [Controlled UI/MSW and real HTTP/RLS checks](../testing/vendor-weight-variance-2026-12-11.md) do not close the independent signed-in/Android/Fleet acceptance below. Private evidence-file permissions remain Fleet/Driver-only.

- Confirm both owners can review the proposed version through their UI before approval.
- Verify a driver load and unload journey on a connected Android build and a participating fleet review.
- Verify both business owners can use the implemented adjustment proposal/approval UI to review and dispute the exact amount and event history. Settlement remains a separate payment workflow.
