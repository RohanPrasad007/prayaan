# Current local two-order pooling repeat - 11 December 2026

**Subsequent disposition — 11 December:** Lakshay explicitly approved closure of the implemented cards; the original implementation was moved to Done. Independent Rohan QA remains open unless separately evidenced. This does not change the recorded test results or establish hosted/device acceptance. See [current status](../status.md).

Implementation: https://trello.com/c/W2JBwc5n. Base revision: `278d7f563659dbf2e8f81053ef78c2900cbad0d2` (PR #475). Use the [account-to-delivery procedure](pooling-account-to-delivery.md) for independent app acceptance.

## Scope and fixture corrections

`node scripts/test-pooling-mvp.mjs` exercises the current HTTP handlers and runtime PostgreSQL actor/RLS policies against canonical `vt-staging`, organization `tester`, account `akshaytester5280@gmail.com`, project `aqziacloliklfqxvtzjj`, with schema through migration174. It uses generated synthetic identities and deterministic road geometry. It does not sign in a real person or certify the installed Driver, live routing, private photo upload, SMTP delivery, official documents or bank settlement.

The repeat exposed outdated test prerequisites rather than a successful retired Demo path. The fixture now includes a separate synthetic reviewer and current manually reviewed Driver/vehicle documents. These prerequisite rows are owner-seeded solely for this controlled test; they do not establish that Admin review or Storage works. Readiness is asserted under the Fleet actor. Both simulated and strict modes must deny a DEMO entity even with current reviewed documents; an explicitly VERIFIED entity is used for the supported journey.

The packing test first verifies an unlinked profile is rejected, then links the actual version through the Seller catalogue HTTP endpoint before saving packing. Existing exact quantity, wrong-party, stale-version and locked-consignment checks remain.

Cleanup includes e-POD document rows before trip-consignment deletion, removes only the generated actors' notifications and runs on one transaction/client. A final notification deletion follows fixture outbox removal to cover notifications generated during teardown. Failed-run residue was inspected and recovered only by exact synthetic identity patterns, bounded timestamps, fixture business names and IDs; no real shipment or unrelated historical fixture was removed.

## Verified result

All three connected test files/cases pass on 11 December: active two-order pooling, linked consignment packing and versioned packing profiles. The final run completed in 132.73 seconds, including transactional cleanup. API typecheck and the 260-document link check pass. No production handler, migration, dependency or environment value was changed by this repeat.

## Acceptance boundary

The test covers dispatch, a locked second-order insertion, retained assignment, separate pickup and buyer handover authorization, exact packing/capacity state, completion of both consignments and final persisted DELIVERED trip status. This remains the two-order on-route pilot, not general repeated pooling or invitation/hold conversion.

Rohan must independently follow the linked normal-app procedure with matching revisions, Admin-approved entities, isolated accounts, actual uploaded GPS/photos and separate pickup/drop codes. Record observed results and unavailable prerequisites. Hosted acceptance remains deferred to 13 December under the Vercel account block. The implementation card remains In Progress and uncompleted until Lakshay explicitly approves Done.
