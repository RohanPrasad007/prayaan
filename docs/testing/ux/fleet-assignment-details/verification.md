# Fleet Assignment Details — card 416

Branch `rohan/416-fleet-assignment-details`, stacked after Assignments PR 640.

Record identity, server status, actions and urgent blockers now precede saved route/current progress. Desktop gives the existing interactive route and server progress adjacent columns; small screens retain one reading order. Section links use 44px targets. Documents/delivery tools and immutable recorded history are accessible disclosures; their existing components remain mounted so draft/query state and server gates are retained. Existing route provenance is already expandable and remains unchanged.

Removed fabricated 18.4/17.9/-0.5 tonne exception values, an unconditional Driver KYC claim and automatic acknowledged text for records without acknowledgement. Explicit zero survives. Missing/nonfinite/empty weight/package data stays unknown in the API mapper and UI; no difference is computed without both weights. Cancelled/completed/reassigned records have no reassign/cancel shortcuts. No route, financial, measurement or dispatch write policy changed.

## Verification

- PASS: focused cancellation, incidents, load review and Fleet progress suite before final regression additions (19 tests).
- PASS: final full Fleet suite, 108 files / 726 tests; Fleet typecheck and lint. Regression covers terminal actions, missing baselines, explicit zero, malformed numeric values, existing cancel/incident/progress/map flows. Commit localization guards run before push.
- NOT RUN: authenticated visual/E2E, screenshots, keyboard/screen reader and fluent Hindi/Kannada acceptance. The current Fleet browser session returned FLEET_SESSION_UNAVAILABLE during the preceding task. No production build against the user's shared dev .next. No 100%/10/10 certification.

## Manual acceptance

1. Open a single-order and pooled assignment. Identify public reference, actual recorded status and blocker before route; map stop numbering and progress actions must still target the saved trip/current stop.
2. Test narrow phone/tablet/desktop layouts and keyboard section links/disclosures. Check route/progress columns for overflow and visible focus; open documents/history without losing current drafts.
3. Fail route/progress reads and refetch. Verify existing error/stale state remains explicit; missing road geometry must not become invented lines or a successful route write.
4. Exercise permitted predeparture/remaining-route edits on isolated data; completed stops remain immutable and writes still require existing reasons/versions/confirmation. Refresh after ambiguous write outcomes, never assume success locally.
5. Cancel/resolve an incident using isolated fixtures. Confirm operation feedback and required existing validation. Completed/cancelled/reassigned records offer no cancellation/reassignment action.
6. Review load/exception metrics with zero, absent reference and real discrepancy. No fabricated baseline, NaN, shortage or KYC certification appears. All zero/reference values retain their recorded meaning.
7. Verify documents, E-way, split delivery, review and history tools and business/account switching under a valid session. This task retains their existing policies rather than authorizing additional actions.
