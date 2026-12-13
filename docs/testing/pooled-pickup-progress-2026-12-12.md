# Pooled pickup progress — 12 December 2026

Implementation task: https://trello.com/c/dH0Qz5T7 .

## Cause and change

The pooled route API did not return pickup PIN verification or saved load progress. The Driver screen always rendered an empty PIN form, even after the code had been consumed. The ordinary pickup screen already uses saved verification state.

The pooled response now projects verification for the exact trip, consignment and current acknowledged Driver, rejecting revoked codes. It includes saved load status, evidence presence and item variance. The Driver shows verified PIN and saved measurements after navigation/reopening, hides redundant PIN entry, and links directly to the saved load. Preflight refresh also recovers a previously consumed code without posting another verification request. Other Sellers and revoked verification still require a valid code. Existing server handover/commercial/readiness/version/measurement checks are unchanged.

Current pickup/delivery and consignment reference are labelled separately from cargo already onboard. New copy has Hindi translations. No migration, dependency, route mutation or measurement approval is part of this change.

## Reported load investigation

Read-only inspection of the reported Sachin pickup found a consumed, non-revoked code verified by its assigned Driver and saved load evidence. Weight1020kg and20 packages match the profile allowance. However, the order line is1000KG and the saved actual item count is100KG. Item variance correctly keeps this load REVIEW_REQUIRED; the NO_BASELINE profile assessment does not override that variance. The UI now identifies the item discrepancy and directs the Driver to the saved load/Fleet correction flow. No quantities or approvals were rewritten.

The new SQL projection was read against that trip: current assigned Driver returns pickupCodeVerified=true, pickupLoadStatus=REVIEW_REQUIRED, pickupEvidenceSaved=true, pickupItemVariance=true. A different synthetic Driver UUID returns pickupCodeVerified=false. This owner readback verifies projection, not authenticated endpoint/RLS or native device acceptance.

## Validation

API tests cover consignment isolation and load/evidence/review projection, plus existing planner, pickup readiness and first-measurement behavior. Driver tests cover mount/reopen recovery, successful verification readback, preflight recovery, next Seller, revocation, pending evidence/review, stale route handling and normal pickup parity. Run focused pickup, measurement-review and departure suites. Driver typecheck and lint are required; existing lint warnings are recorded in the PR.

OpenAPI and generated client include the additive progress fields. Older clients may ignore them; updated Driver and API are needed to remove the repeated form. No authenticated emulator action or dispatch was performed for validation.

## Manual acceptance

1. Open a current pooled pickup, verify that Seller's code once, then inspect and record its actual quantities/photos.
2. Return to Pooled route, refresh and reopen the app: PIN stays verified, saved load is visible, and no second code is requested.
3. When measurement review is pending, completion stays disabled with the real discrepancy message; View saved load opens that consignment directly.
4. With a legitimately accepted load, Complete pickup uses the saved stop/version. The next Seller gets a separate PIN form.
5. Refresh after a revoked code, changed route or account switch. Verification must never transfer to another Driver or consignment.
