# Repeated whole-consignment pooling

[Same-Buyer split delivery](split-delivery.md) is the paired extension being verified. It retains conservative parent capacity through the last gate, exact allocation identities and ordered drop blocks; it does not make arbitrary interleavings or multi-Buyer splits general.

Implementation: Ready task [#356](https://trello.com/c/RttRFgUU), 12 December 2026. This change extends the earlier two-order pilot. Release state and test evidence are recorded in [verification](../testing/remaining-route-pooling-2026-12-12.md); an implementation check is not independent native acceptance.

## Planning and execution are separate

Fleet may plan valid saved packing before Seller readiness. Discovery returns `planningEligible`, `pickupReady`, `pickupState` and a structured `blocker` with `code` and `responsibleRole`. Request status, packing and the current fixed Buyer-accepted price determine discovery eligibility. Vehicle, subscription, road, actual occupancy, physical fit and deadlines are authoritative in preview/claim. A candidate is not a booking.

`GET /fleet/pooling?businessId=...` accepts `limit` (1–100, default 50), independent `tripOffset`/`requestOffset`, and exact UUID `requestId`/`tripId`. Results use deterministic creation-time/ID ordering and continuation offsets. Direct selection uses an exact request query; absence from a discovery page is never proof of unreadiness. Fleet-only hidden flags remain reversible and business scoped. Disabling a truck's new loads does not cancel cargo and does not prevent explicit remaining-route recovery.

## Remaining-route planning

`remaining-pool-plan.ts` projects actual onboard cargo, future pickups and drops, and an evidenced contiguous completed prefix. A position in an array is never physical completion. Legacy first pickup completion requires recorded/resolved loading evidence plus custody status; committing a revision records the supporting evidence IDs in an audit event.

For an addition, the planner searches pickup-before-drop insertion slots while preserving the relative order of existing pending work. A current stop with an arrival, relevant measurement or begun pickup handover stays first. A historical LOAD does not lock the later DROP. Each directed road leg is memoized within one calculation. The explicit search budget is 12 pending stops and 48 distinct directed provider lookups; reaching it returns `POOL_PLANNING_LIMIT`. Completed history plus future geometry must fit the shared aggregate payload limit. There is no one-addition counter.

The first future geometry begins at the fresh uploaded Driver position; its canonical leg is anchored to the last completed stop ID. Its audit stores the GPS origin. Earlier completed legs retain their IDs, geometry and allocations. These are remaining driving estimates, not a reconstruction of travel already performed.

Capacity uses occupancy on every future leg, not the sum of all orders ever carried. Weight is at least the recorded actual LOAD weight or saved planning weight, whichever is greater. Volume, declared package equivalents, body, refrigeration, hazardous cargo and package length retain their checks. Unknown physical package equivalents remain unknown; physical review covers floor/orientation/door clearance and is not automatic 3D packing. Genuine measurement reviews block route changes.

Provider geometry is mandatory. Every remaining delivery deadline and planned trip end is rechecked, including preview review time. `target_pickup_at` supplies the existing planned pickup target; it does not promise readiness. Stop service and travel buffers use the published tariff. Unknown Seller waiting is disclosed through conditional ETAs and is never replaced with invented waiting minutes.

## Atomic revisions and fixed money

Preview stores actor/business/trip/request, operation, policy and a stable fingerprint of cargo, packing, accepted prices, completed/current stop state, evidence, handovers, GPS, vehicle and trip timing. JSONB key ordering cannot change identity. Claim uses the same actor, original idempotency key and preview versions, locks the vehicle schedule, trip/assignment/vehicle/request/cargo, and revalidates before writes. An uncertain response must reconcile the same request.

Only future stops/legs/memberships change. The claim validates full booked gate linkage and per-leg occupancy again. Completed stop IDs/addresses/sequences and completed leg allocations are protected by database triggers. Insertion or moving allocations into completed history is also rejected. Each revision has a unique `(trip_id, trip_version)` and immutable before/after audit. Cargo can belong to only one current trip.

Each accepted price remains fixed. Completed allocations are subtracted from that price; only its exact remaining minor units are allocated over future occupied legs. A nonzero remainder with no future membership is a conflict. Repeated additions, removal and replanning cannot reprice goods or payments.

## Explicit Fleet recovery

Preview/claim accept `operation: ADD | REPLAN | REMOVE` (default ADD). `GET /fleet/pooling/trips/:tripId?businessId=...` lists owned assigned cargo and whether it is unpicked. Fleet's route-action selector uses this list, not open opportunities, for recovery.

REPLAN refreshes the remaining road calculation, or accepts an exact explicit order of outstanding stop IDs through the [remaining-stop editor](pooled-route-replanning.md). Completed/current-stop locks, approved split blocks and booked terms remain protected; omitting the order retains the saved order. REMOVE needs a reason of at least 20 characters and refuses any loaded, measured or pickup-code-consumed cargo. It removes only future membership/stops of the unpicked consignment, revokes unused trip pickup codes, clears its ETA and returns cargo to READY/PENDING. Its request remains ACCEPTED by the same Fleet; prior acceptance provenance is retained, or this explicit actor acceptance is recorded. Carrier-bound freight, Buyer consent and payment records are retained. Release does not make the load an unowned marketplace opportunity. Fleet must arrange the retained commitment explicitly.

If removal leaves only physically completed cargo with all Buyer account receipts already confirmed, the same transaction closes the trip, assignment and reservations. Otherwise resources remain busy until every required delivery/drop PIN receipt finishes. A closed trip cannot be reopened for another insertion.

## Driver and Buyer boundaries

The Driver reads the deterministically latest revision and sees per-cargo planned/unready, ready, arrived/waiting, loaded, receipt-pending and delivered status. Readiness refreshes every 15 seconds while the screen is active. Out-of-order reads cannot overwrite newer state. Pickup code input belongs to the exact stop and trip revision and is rechecked before submission. Unready cargo cannot authorize PIN verification or pickup completion. Physical arrival and inspection remain separate observations; Fleet recovery is explicit. Pooled arrivals must identify the current pickup, so stale queued arrivals cannot silently attach to a different stop.

Every pickup keeps Seller code, freight/payment, document and measured-evidence gates. Each drop keeps separate quantities, photos, receiver verification and Buyer account receipt. Delivery submission alone does not make the Driver available. Whole-trip delivery writes remain forbidden on pooled trips. Outbox notices distinguish added, replanned and released pickups; they target the actual assigned Driver, including the completed assignment after a final release. Connectivity is required for authorization/route changes; queued work is not confirmation and stale stop versions must reconcile. Within-consignment splitting, automatic matching and truck-certified navigation are outside this change.

## Rollout

Forward migration `20261212018900_remaining_route_pooling.sql` is applied on canonical vt-staging with matching source checksum and permission/history checks; it must precede this API in any fresh deployment. Release the paired Fleet and Driver clients after the API. Do not edit migration152 or earlier history. Audit existing duplicate trip memberships before the new uniqueness index; fail and investigate rather than deleting business data. The only canonical database is vt-staging in tester under akshaytester5280@gmail.com, project `aqziacloliklfqxvtzjj`. No new environment variable or dependency is introduced. Hosted activation remains deferred to 13 December 2026.

[Pickup proximity discovery](pooling-pickup-discovery.md) adds the approved default200 km geodesic truck/remaining-road search. Current ADD previews use the V5 pickup-search snapshot, preserving split allocations and pickup timing from earlier policies; GPS accuracy remains200 m and old configuration/GPS/route facts invalidate claims.

## Automatic invitation follow-up

[Automatic travelling-truck invitations](pool-match-invitations.md) reuse this exact planner and snapshot. They check one pair per existing worker tick, publish only known-ready qualified matches, rank actual approach within each Fleet business and retain the original explicit preview/claim. General hold-backed booking conversion stays separate.
