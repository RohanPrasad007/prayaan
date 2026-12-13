# Packing declarations and transport capacity

The [remaining-route pooling extension](remaining-route-pooling.md) supersedes ready-only and single-addition pilot limits. Its migration and paired-client verification are tracked separately; the separately implemented [explicit hold/booking workflow](capacity-hold-booking.md) supplies temporary single-vehicle commitments.

[Profile-confirmed cargo readiness](profile-confirmed-readiness.md) derives saved physical totals after explicit Seller confirmation, with shipment-only edits, atomic assigned-capacity checks and separate Driver measurement provenance. Legacy measured readiness remains available; physical packages have no invented legacy-equivalent conversion. Migrations183–185 are applied; independent Rohan/hosted acceptance remains separate.

The [Vendor profile-management update](../testing/vendor-packing-management-2026-12-11.md)
adds current-version revision/archive controls and pinned saved-plan readback.
Library changes require explicit listing relinking and never replace booked history.

The [Fleet advisory client](fleet-advisory-vehicle-fit.md) now reads the existing
fit endpoint in request detail/vehicle selection, displays explicit reason and
window states and validates the travelling pilot preview before enabling claim.
It reserves nothing and does not complete general hold-backed invitations.

Current implementation: versioned seller packing, consignment snapshots,
static vehicle-fit checks and binding remaining-route on-route claim checks are
implemented. [Explicit vehicle hold and booking conversion](capacity-hold-booking.md) is implemented separately; general eligible-recipient optimization remains broader work. A planning declaration is not physical readiness, a scale reading or
proof of 3D truck fit. See [current pooled freight](../domain/pooled-freight.md).

## Current contracts

An active seller member can create, list, revise and archive reusable physical package profiles through `/api/v1/packing/profiles`. A profile belongs to one seller business and one sale unit. Each revision appends an immutable row with its version, outer length/width/height in millimetres, gross shipping weight including packaging in grams, units per pack, package type, stackability and optional maximum stack height. The profile's current-version pointer is protected by a deferred foreign key. The API uses a row lock and `expectedVersion` for edits. Archived profiles disappear from the active list, but historical versions remain.

The seller-only `/api/v1/packing/plan-preview` takes one or more declared package lines and calculates whole outer-package count, gross-weight upper bound, external volume and non-stackable floor area. Quantities and units per pack are decimal strings to four places. Partial packs consume a full outer package; their gross weight remains a conservative upper bound unless actual measurements are separately recorded. The calculator rounds volume upward to four decimal places. It does not infer a universal bag size, density, nested pallet volume or a courier chargeable weight.

The profile migration is `20261208013700_seller_packing_profiles.sql`. The consignment snapshot migration is `20261208013800_consignment_packing_versions.sql`; request visibility and the seller-scoped request-state lock follow in `20261208013900` and `20261208014000`. All were applied to the guarded VT Supabase project `aqziacloliklfqxvtzjj` in the `tester` organization. Runtime reads and writes use seller-business RLS; runtime SQL cannot update the profile's business, sale unit or creator columns. Connected tests verify profile history, stale edit rejection, cross-business isolation, immutable scope, archiving and consignment snapshot stability.

An active seller member can declare packing lines against each consignment order item through `PUT /api/v1/consignments/:consignmentId/packing-plan`. Each line names the current seller profile version and its exact sale quantity. The API checks full order-item quantity coverage, then stores an immutable physical declaration and a new consignment version. Later profile edits do not alter the snapshot. It records conservative weight, volume and package count as planning data, leaves cargo readiness false, and rejects stale writes and declarations after a transport request is accepted or closed. An existing open request can still predate the declaration; that request is not capacity qualified.

For a static road route containing such a declaration, Fleet must explicitly confirm `cargoFitReview` after checking package dimensions, vehicle access and handling constraints. Human notes are optional under migration174. The API records reviewer/time and optional note on each affected route leg, checks weight and volume, and does not substitute package count for the legacy abstract `package_capacity`. The stop plan reports physical package count separately and leaves the legacy equivalent total null. This is an auditable operator judgement, not automatic 3D fit or a capacity-qualified transport invitation. Replacing the reviewed vehicle requires a new route and fit review. Migration `20261208014800_route_cargo_fit_review.sql` and the later optional-notes change are applied to the guarded VT database.

Fleet can read `GET /api/v1/transport-requests/:requestId/vehicle-fit-preview?businessId=...` for a selected active Fleet business. It reports the current consignment and packing versions with each roster vehicle’s static payload, volume, body, refrigeration, hazardous-cargo, length, status and official-verification or manual-document-review reasons. The response is private and uncached. A passing static check remains advisory: it does not establish package orientation, door clearance or floor fit. Optional paired planning-window timestamps report recorded reservation, planned-trip and active-hold overlaps, but the read does not reserve capacity or authorize a claim. The [explicit hold path](capacity-hold-booking.md) supplies binding vehicle-window commitments; general pre-claim recipient optimization remains separate, and travelling pooling retains its locked preview/claim.

Migration `20261208015100_vehicle_capacity_holds.sql` is applied to the guarded VT database. It adds private, time-bounded vehicle hold records with one active hold per request and an overlap exclusion among active holds. Only an active member of the owning Fleet business can read or change one through the restricted runtime role; immutable evidence and terminal state transitions are enforced in the database. Route commits, assignment and reassignment now serialize on the vehicle and reject recorded reservations, planned trips or active holds that overlap their window. Connected tests cover the shared lock, restricted-role isolation, immutable fields, overlapping hold rejection and a successful replacement after release. Rejecting an accepted request now releases any active hold in the same transaction. The new [hold API and Fleet panel](capacity-hold-booking.md) create/release/convert holds with road and static fit qualification. An ACCEPTED request alone still does not prove held capacity.

## Current on-route claim

`routes/active-pooling.ts` validates the selected travelling truck, acknowledged
assignment, uploaded GPS, booked cargo/packing, current accepted VT price,
vehicle compatibility, route geometry, overlapping-leg capacity and delivery
windows. The saved preview reserves nothing. Claim locks/revalidates current
versions and atomically updates request, cargo and route on the same assignment.
There is no owner reservation timer or manual detour/wait form. Owner physical-fit
confirmation is required; a note is optional. It is not automatic 3D packing.

## Hold design and broader invitation scope

### Binding claim sequence

The current `ACCEPTED` state is a request claim, not a vehicle booking. The
advisory fit read must never be reused as a claim authorization because another
dispatcher can assign the same vehicle after the read. The explicit hold path now adds a separate transaction boundary alongside ordinary unheld dispatch; it does not turn every acceptance into a vehicle booking. The following design informed the implemented explicit hold path; the [current contract](capacity-hold-booking.md) defines exact scope and release status. It remains separate from travelling pooling and broader eligibility optimization:

1. The caller selects an authorized Fleet business, a particular owned vehicle,
   a pickup-to-delivery planning window, and the current cargo and request
   versions. The server requires a complete seller packing declaration and
   checks static compatibility, active vehicle compliance, the relevant
   corridor and an explicit physical-fit review where geometry is unknown.
   A missing route or window is an unresolved qualification, never a match.
2. Lock the request and consignment, then serialize all vehicle scheduling
   writers for that vehicle. Under that lock, re-read vehicle state, active
   driver/vehicle reservations, planned trips and unexpired capacity holds for
   the requested window. Reject a conflict with a stable reason and leave the
   request open. Include the cargo version and checked-at time in the result.
3. Insert a short-lived hold tied to the request, Fleet business, vehicle,
   window, cargo version and actor, then commit the request claim in the same
   transaction. A replay of the same idempotency key returns the same live
   hold; a changed vehicle, window or cargo version requires a new attempt.
   Do not reserve every vehicle merely because an invitation was viewed.
4. Trip creation consumes that hold for the same request, vehicle and window.
   Driver assignment converts it to the existing vehicle reservation without
   an unlocked gap. Cancellation, rejection, expiry, changed measurements and
   failed booking release or invalidate the hold and expose a rematch action.
   An accepted request stays visible as at risk if its hold expires; never
   silently advertise it as capacity backed.

The existing `app.resource_reservations` exclusion constraint only covers
assignment rows. A hold in a second table cannot rely on that constraint to
prevent a race with assignment. Every vehicle scheduling writer, including
assign, reassign and route vehicle replacement, must acquire the same vehicle
lock in a consistent order and check both tables. Expiry must be decided from
`expires_at` under that lock; a partial index using `now()` would not be valid
for this purpose. Add a database invariant or a shared lock helper and test
two simultaneous claims, claim versus assignment, expiry versus conversion,
and a retry after a lost response before enabling the new claim path.

1. Support separately confirmed custom loads and prevent an actionable transport request until a physical declaration is complete. Existing order confirmation creates open requests before this step; those requests must not imply vehicle fit.
2. Distinguish seller planning declarations from final packed measurements and pickup scale evidence. Keep the goods order valid when logistics data is missing, with an explicit seller-completion state. Do not treat the calculator's upper-bound weight as a confirmed scale reading.
3. Compare load payload and volume against a particular truck and scheduled window. Non-stackable floor area, height, orientation and door dimensions need vehicle-specific declarations; missing geometry means review, not fit. The existing `package_capacity` field has no established physical-unit mapping to profile package count, so do not equate them silently.
4. Qualify a Fleet recipient before exposing an actionable request or permitting a claim. Recheck capacity and overlapping reservations under lock before commitment. Keep advisory quote opportunities separate from capacity-backed assignments. Existing accepted requests remain visible when a later measurement makes them at risk.
5. Recheck claims, quote acceptance, assignment and seller measurement revisions; publish reason codes, cargo version, capacity time and recovery actions. Connected Vendor and Fleet client acceptance follows the API handoff.

See the [endpoint reference](../api/endpoint-reference.md) for request and response details and the [operational location migration](operational-locations.md) for route provenance. The [packing and capacity Trello card](https://trello.com/c/Rh9SqB8V) tracks the unfinished binding and qualification work.

## Listing-owned planning declaration rollout

The [new contract](../api/listing-packing-handoff.md) makes physical declarations version-pinned listing options with a default. New standard, offer and RFQ bookings derive their initial planning version transactionally; missing defaults block booking rather than inventing package measurements. Seller adjustments select another version linked to that order-item lot before staging. Initial planning never marks cargo physically ready or proves truck fit. Migration168 is now applied; matching Vendor listing/checkout code is merged. Older rows receive no manufactured backfill. [Shared rollout evidence](../operations/migration-rollout-2026-12-11.md) does not establish independent release acceptance.

## Advisory automatic invitation qualification

[Automatic travelling-truck invitations](pool-match-invitations.md) now reuse remaining-leg weight/volume and compatibility, fresh GPS/road/timing and current accepted-price checks before suggesting a ready pickup. They explicitly reserve nothing and require Fleet physical-fit review and a new locked claim. This completes advisory automatic qualification for travelling trips, not the general capacity-hold binding/conversion proposal above.
