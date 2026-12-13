# Buyer-approved split consignment delivery

[Fleet progress](fleet-split-progress.md) provides the selected business’s unified route/stop/consignment/leg view. Measurements, handover proof and receiver receipts remain separate; recorded remainders never replace conservative booked capacity.

Implementation and local verification are complete on 12 December 2026. [Implementation card](https://trello.com/c/lDpNvPDm), [verification](../testing/split-delivery-2026-12-12.md), [endpoint contract](../api/endpoint-reference.md#approved-split-delivery-migration193). Publication and canonical migration status are recorded in the verification document. Independent [Rohan QA](https://trello.com/c/q2JEHUm9) remains in Review.

## Product policy

One consignment may have two to four delivery gates belonging to the **same Buyer**. The Buyer explicitly approves their order, current saved gate versions and the complete item/weight/volume/package allocation **before the advance**. Quantities must add up exactly; there is no invented residual last drop. Different Buyers, changing allocations after payment, and live rerouting after loading require a separate approved policy.

A placed order with saved packing may be edited before any successful advance, active bank instructions, trip membership or physical loading. Paid or booked orders keep their approved delivery plan. Plan edit/removal locks the order before its cargo, checks expected order/cargo/latest-plan versions and retains superseded history. Removal restores the original booking snapshot, so a prepayment packing change need not remain trapped behind a split plan.

Every change increments routing/cargo/order versions and supersedes active freight estimates. Pricing visits **every** approved gate, sums authoritative road distance/travel time and includes service time for pickup plus every drop. It retains per-leg provider provenance; it never uses a straight line or presents the first leg's geometry as the full itinerary. A failed/mixed-provider route does not create a partial quote. Existing explicit full-price acceptance remains required before the advance. The tariff is unchanged; pooling does not silently alter accepted freight.

## Planning and capacity

Fleet sees each immutable allocation in the booked stop editor and explicitly confirms stop order and physical fit/access. Every allocation ID must occur once at its approved gate in approved sequence. The parent is onboard before each drop, stays onboard through intermediate drops and leaves exactly at the final allocation. Metadata must survive both initial planning and remaining-route revisions.

The remaining-route planner carries separate `partialDropConsignmentIds`; ordinary final membership changes continue using `dropConsignmentIds`. Initial split trips use stop-level execution even without an earlier pooling-add revision. A previous gate's unload does not lock another pending gate. Prepared/completed stop identities and evidence remain protected.

The first release reserves the **whole parent planning capacity until its last gate**. It displays actual remaining physical cargo separately. It does not advertise capacity released by every partial unload. For an incoming split load, bounded pooling search inserts its pickup plus an ordered contiguous drop block; it does not claim globally optimal arbitrary interleavings. Existing six-stop initial road planning and remaining-route search budgets still apply.

## Actual quantities, variance and correction

Actual onboard cargo starts with the Driver's recorded **LOAD**, including a pickup shortage that still has its own review report. Per-drop UNLOAD rows use `split_drop_id`; there is no synthetic aggregate UNLOAD. Item quantities remain decimal strings with four places, weight with three and planning volume with six. Conservation uses integer-scaled arithmetic and database numeric totals, never floating-point residuals.

The current acknowledged Driver supplies every loaded item once (including zero allocations), actual packages/weight, current trip version and a separate ready UNLOADING evidence record. The server rejects wrong assignments/stops, unknown/duplicate lines, an item above its approved gate allocation and any total above actual remaining onboard cargo.

A whole-load tolerance cannot manufacture a measured loading baseline for each individual gate. Per-drop assessment compares the **approved allocation** (`ORDERED` baseline with no tolerance policy applied). Exact weight/items/packages may be recorded directly; any difference needs explicit Fleet variance resolution. Total actual loading-versus-unloading conservation remains a separate final guard.

Before preparation, Driver corrections require the exact event revision and a reason. Existing audit triggers preserve the previous scalar/item/assessment snapshot. Corrections retain their original evidence. Prepared or receiver-signed measurements cannot be rewritten; later measurement changes invalidate any earlier reconciliation fingerprint.

## Separate receipts and final completion

1. Driver measures the current gate and resolves any per-drop variance with Fleet.
2. Driver prepares a separate ready DELIVERY proof. Open exceptions or unresolved assignment changes block handover. Preparation does not complete the stop.
3. Buyer reviews the actual quantities and private proof links, then issues that gate's six-digit receipt code. It expires after five minutes, allows at most five failed attempts and has a one-minute replacement cooldown. Read projections never expose codes or hashes.
4. Current Driver verifies the code online against the exact route version and prepared proof. One receipt completes only that gate; the next stop then unlocks. The parent stays `IN_TRANSIT` after intermediate receipts.
5. Before final preparation, all drops must be reviewed and actual loading must equal physical unloads plus any **explicitly Fleet-accounted shortage**. Missing cargo is never silently counted as unloaded.
6. The final signed allocation is narrowly projected into the existing consumed consignment handoff record. Old whole-trip/whole-consignment issuance cannot bypass split receipts. Successful verification is final receipt for that gate. Once all allocations/receipts and balance checks pass, the same transaction completes the parent through migration196's guarded receipt witness; no subsequent Buyer email confirmation.
7. Final Buyer confirmation closes the parent/order, and trip/assignment resources close only when all participating consignments finish. The e-POD sums every physical unload, lists each gate's receipt/evidence and separately records any accounted shortage. It does not certify bank settlement or government document authenticity.

Fleet shortage accounting requires owning-Fleet authority, an explicit acknowledgement, explanation and the current complete measurement fingerprint. The server computes loading minus all unloads in every item/weight/package dimension; the client cannot nominate a fabricated loss. The record is append-only and does not change physical measurements, goods prices or bank payment state.

## Client and recovery boundaries

Vendor Order Details hosts a scoped Query-backed/RHF/Zod plan editor, version-bound approval/removal, per-drop actuals/receipt codes and private proof links. Interrupted identical approval retains its original idempotency key/body instead of creating another plan. Paid/stale/cross-business state blocks writes.

Fleet dispatch and corrected-trip planners preserve every allocation ID. Assignment detail shows actual loaded/unloaded/remaining cargo, individual receipts, explicit variance review and separate shortage accounting. A narrow authorized receipt-state function lets Fleet see signed receipts without granting access to private OTP hashes.

Driver's split screen is keyed by Driver/trip/allocation. Local photo/input drafts survive focus/reload; confirmed uploaded evidence accompanies durable split quantity mutations. The existing SQLite queue retains original keys and actor/stop/version provenance, distinguishes each allocation/revision, refuses a different uncertain body and preserves conflicts for deliberate review. Replays confirm the Driver session and the server atomically rechecks assignment/route/current stop. It never silently changes the queued version. Unuploaded offline photos remain drafts. Expiring receipt codes are online actions and are never queued. Split summaries show all drops rather than the first UNLOAD as a whole-consignment total.

## Persistence and rollout

Migration `20261212019300_split_consignment_delivery.sql` follows pickup-timing and audited pickup/capacity migrations190–192. New tables are `app.consignment_split_plans`, `app.consignment_split_drops`, `app.split_drop_handoffs` and `app.split_delivery_reconciliations`. Existing stops and load events gain allocation FKs. Whole LOAD/UNLOAD uniqueness is preserved through partial indexes; split drops get one measurement per trip/allocation.

RLS uses the restricted `prayaan_api` runtime. Buyer approval is checked against the actual order; Fleet read/reconciliation uses its own trip; writes need the current Driver assignment. Deferred constraints validate complete allocations and actual conservation, including callers that bypass HTTP. Receipt/parent guards preserve immutable signed history and prevent early completion. Security-definer helpers pin search paths and expose only authorized predicates/projections; public execution is revoked.

Apply only the reviewed committed migration through the normal guarded runner, before releasing the paired API and clients. The shared database is exclusively **vt-staging / tester / akshaytester5280@gmail.com / `aqziacloliklfqxvtzjj`**. No dependency or environment variable is added. Hosted activation remains deferred to **13 December 2026** because of the Vercel account restriction. Local synthetic photos, preverified action confirmations and PDF checks do not establish device capture, real inbox delivery or hosted acceptance.
