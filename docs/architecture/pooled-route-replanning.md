# Fleet remaining-stop replanning

Implementation card: https://trello.com/c/AX1N9aS5. Updated 13 December 2026. [Verification](../testing/pooled-route-replanning-2026-12-13.md).

## Fleet workflow

Open Transport requests → On-route pooling → Replan remaining stops, select the travelling truck and an assigned load. The selected load identifies the existing Fleet commitment; the action recalculates the whole remaining route. Earlier/Later controls edit outstanding stop identities. Reload saved stop order discards the draft and refreshes current facts. No booking changes until a successful preview, renewed cargo-fit/road-access confirmation and Apply remaining route.

Completed history is displayed as a count and cannot be edited. A begun current stop stays first. Background refresh does not overwrite a draft; changed saved route facts disable editing/calculation/application until explicit reload. An edited order clears its earlier preview and confirmation. Uncertain claims retain the original body/idempotency key and locked inputs for reconciliation.

## API and commit contract

`GET /api/v1/fleet/pooling/trips/:tripId?businessId=...` returns owned assigned cargo plus `route`: trip version/status, evidenced completed count, current-stop lock, pending IDs/labels/cargo references/split identities, and routing capabilities. It is business authorized, private and uncached. Current-stop lock calculation is shared with the authoritative planner rather than inferred from historical loading.

`POST /fleet/pooling/preview` and `/fleet/pooling/claim` accept optional `pendingStopIds` only for REPLAN: 1–12 unique UUIDs containing every pending stop exactly once. Omit it to retain the existing pending order. The preview echoes the requested IDs. Fleet rejects a response that echoes another order. Claim must use the same array, preview, expected versions and idempotency key.

The server resolves identities to saved stop objects. Callers cannot submit replacement addresses, cargo or prices. Unknown/completed/missing/duplicate stops fail closed. Pickup-before-drop and each leg's physical capacity are checked before spending road-provider calls. A begun current stop cannot move. Approved same-Buyer split gates must remain contiguous in their existing order. The server rejects an invalid proposed order rather than silently optimizing it to a different one; Fleet can reload or edit again.

Snapshot policy `REMAINING_ROUTE_V6_STOP_ORDER` includes the requested order alongside current cargo, evidence, handovers, GPS, vehicle, schedule and accepted quotes. Older snapshots expire through normal stale-preview handling. Under the existing vehicle/trip locks, claim checks the exact order again, current physical state, booked gate linkage, occupancy, geometry, timing and fixed freight. Completed stops/legs retain identity, history and allocations. Future allocations are recalculated without changing Buyer-approved prices. The existing immutable REPLAN revision and `POOL_ROUTE_UPDATED` notification carry the new trip version to the assigned Driver.

The bounds remain 12 pending stops and 48 distinct directed road lookups. Provider failure, missing geometry, missed deadlines and stale versions do not commit. This is explicit bounded route editing, not global optimization or unlimited cargo matching.

## Approval and consumer boundaries

Each order change requires a fresh Fleet physical-fit/road-access confirmation recorded in the revision audit. It does not introduce another Buyer or Driver approval state for an unchanged booked gate/price/vehicle. Changed destinations still require the existing Buyer approval workflow before pickup; post-handover destination changes remain blocked pending a separate approved policy. Driver/vehicle reassignment uses its existing protected workflow. No address edits, arbitrary new stops, rate negotiation or post-handover address override are accepted here.

The canonical trip version, remaining road legs, exact stop IDs and latest immutable revision remain the consumer contract. Driver active-stop execution and Fleet route provenance already read that versioned contract; they need no legacy midpoint or fixed-distance fallback. This task changes no Driver code. Rohan must independently verify Driver notification/readback and current-stop navigation across the revision, including a stale queued action. Controlled HTTP fixtures cover Driver execution after reorder; they are not native acceptance.

## Routing provider evaluation

Current providers are Geoapify `drive` and OpenRouteService `driving-car`. `routingCapabilities.supportedProfiles` describes configured supported profiles, not a claim that both were used on each calculation. Individual road legs retain actual provider/profile/observation provenance. The capability response explicitly reports passenger-car restriction coverage, `truckRoutingApplied: false`, `vehicleDimensionsApplied: false`, `truckSafe: false` and required operator review.

[Geoapify routing documentation](https://apidocs.geoapify.com/docs/routing/) offers truck profile classes including light, medium, heavy and long trucks, with class-specific gross-weight/height defaults. That availability does not establish VT's current vehicle dimensions or legal access. VT payload capacity is not gross vehicle weight. This release does not guess a profile from payload, fabricate dimensions, silently switch providers or claim legal truck navigation. Enabling a future truck mode requires verified gross weight/height/length and goods restrictions, an explicit supported provider policy and acceptance on representative roads. No new account, paid service, key or environment variable is introduced.

## Persistence and rollout

Existing route stops/legs, preview JSON, revisions, event/audit and outbox storage support this change. No schema migration, new environment variable or dependency is required. The sole shared target remains vt-staging in tester under akshaytester5280@gmail.com (`aqziacloliklfqxvtzjj`). No other database was written for rollout. Controlled database tests use a guarded loopback `_test` database and clean up synthetic rows. Hosted deployment and independent device acceptance are separate evidence gates.
