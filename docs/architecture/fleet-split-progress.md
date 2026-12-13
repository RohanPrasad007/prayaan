# Fleet stop and split-consignment progress

Implementation: [Fleet multi-stop split delivery and consignment progress](https://trello.com/c/mXObNqHw), 13 December 2026. [Verification](../testing/fleet-split-progress-2026-12-13.md).

## Where Fleet reads progress

Assignment Details includes **Route, stop and consignment progress** alongside the booked road map and existing split variance/shortage review controls. It reads all consignments belonging to the selected owned trip, not only the split parent. An unrelated load keeps its own readiness, measurements and receipt state.

Planned route order shows each saved stop identity, booked gate, cargo, split allocation, measured load/unload, measurement evidence, handover proof, prepared/receipt-pending state, receiver receipt and completion evidence. The separate actual-completion list uses recorded event timestamps. Legacy pickup completion may have physical evidence without a dedicated completion timestamp; the UI explicitly says chronology is unknown instead of inventing an arrival or timestamp.

Each consignment shows loaded, physically unloaded and not-yet-unloaded weight/packages/items. Split receipt counts remain separate from measured unloading. Quantities in review are labeled provisional. A shortage reconciliation is displayed separately and never subtracted from physical remainder or added to delivered totals. The parent stays open under the existing split execution policy through the final drop/receipt; this display does not advance any state.

Cargo by booked leg distinguishes conservative planning reservations from recorded remaining quantities after preceding measured drops. Planning still reserves the full split parent through its final gate. Recorded leg quantities use current audited measurements; they are not a reconstruction of historical GPS, legal capacity clearance or proof of receiver acceptance. Future allocations without measurements do not pretend to be unloads. Pending/unready cargo has no invented measured loading baseline.

Delayed/readiness-waiting pickups and trip exceptions are visible. A measurement photo alone is never displayed as completed delivery proof; only the stop's prepared/completed handover evidence establishes that proof field.

## API and consistency

`GET /api/v1/fleet/pooling/trips/:tripId/progress?businessId=<selected Fleet UUID>` requires current Fleet membership and checks exact trip ownership. It returns null for a trip without pooled/split execution. Foreign trips are unavailable; choosing another Fleet business does not widen access.

The typed response contains trip/business identity, current trip version, latest route revision, a stable progress fingerprint, stop and completion order, per-consignment measured totals and split state, booked legs with recorded cargo remainders, readiness wait and exception summaries. It contains evidence references and confirmed receipt timestamps, not OTPs, credentials or signed public media links. Current trip ownership/state is read under the same trip row lock used by route and execution mutations; this read does not write business rows. The public response is validated and invalid stored progress fails with `STOP_PROGRESS_CONFLICT` instead of fabricated totals. Date values are normalized to the JSON contract. Missing optional item titles use an explicit item-ID label.

Ready stop photos can be opened through the existing authorized media endpoint. Prepare proof photo requests a new HTTPS link only on demand; Open proof photo uses a new tab without opener access. Links expire after at most 60 seconds, are not persisted and cannot be opened after local expiry without preparing again. Measurement-only media never becomes handover proof.

The endpoint is private/no-store. TanStack Query keys include user, selected business and trip; in-flight reads receive cancellation signals. The view remounts on scope changes, never carries the previous business's cargo as placeholder data, refreshes every 15 seconds and on explicit Refresh, and rereads saved state on remount/reload. Focus alone does not initialize the application. A changed trip revision produces a visible notice to reload planning/handover forms. This read view does not authorize mutations; those keep their existing version/fingerprint/idempotency checks. On refresh failure the view hides unverified earlier progress and offers recovery.

## Existing boundaries

[Same-Buyer split delivery](split-delivery.md), [remaining-stop editing](pooled-route-replanning.md), [final receipt by Buyer PIN](delivery-pin-final-receipt.md) and existing variance/shortage review actions remain authoritative. No new pricing, destination, payment, receipt, routing profile or completion policy is introduced. Migration `20261213019800_fleet_stop_proof_read.sql` adds `app.fleet_stop_proof_media(uuid)`: an owner-only, fixed-search-path SECURITY DEFINER read of ready media already linked to prepared/completed stop proof or recorded/resolved loading. Raw evidence RLS remains Driver-only. PUBLIC execution is revoked; the restricted runtime `prayaan_api` receives EXECUTE. Apply this migration before the paired API. No dependency or environment change is needed.

The shared target remains only vt-staging in tester under akshaytester5280@gmail.com (`aqziacloliklfqxvtzjj`). Controlled tests use a guarded loopback database and synthetic/rollback fixtures, not shared operational records. Hosted/native acceptance remains separate from local verification.
