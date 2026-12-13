# Pickup opportunity discovery around a travelling truck

Implementation: Lakshay. [Task](https://trello.com/c/OVMq6QOD). Updated 13 December 2026. [Verification](../testing/pooling-pickup-discovery-2026-12-13.md).

## Approved meaning of 200 km

Lakshay approved inexpensive **straight-line discovery**: a booked pickup is a candidate when its WGS84 geodesic distance to either the current valid truck fix or the remaining saved road route is at most 200,000 metres. PostGIS geography/ST_DWithin supplies the inclusive metre boundary and ST_Distance supplies separate truck/route distances. This is neither GPS uncertainty nor a 200 km maximum road detour. Rivers, one-way roads and access restrictions still require the actual directed road preview.

GPS remains a matching trip/acknowledged-Driver fix no older than 600 seconds, with accuracy at most 200 metres and the existing two-minute future-clock tolerance. Null, blank, negative or nonfinite accuracy is rejected. Missing coordinates cannot become a fabricated fix. Fleet sees the last search fix age/accuracy, search range, separate pickup proximity and actual extra driving/ETA from the provider preview.

`VT_POOL_PICKUP_SEARCH_RADIUS_KM` is an optional API setting, default 200, integer 1–1000. It changes discovery policy, not GPS accuracy, booking windows or accepted freight. Changing it invalidates saved previews through the policy snapshot. Existing local environments use the default without adding a credential; the template/handoff inventory includes it.

## Remaining road and missing data

The API projects physical stop completion from saved stop/leg membership, measurements and completion events. Completed history is excluded. Every retained leg must have supported provider provenance and bounded ordered geometry matching its booked endpoints. For the current inbound leg only, PostGIS trims the saved line from the closest GPS projection to its endpoint. Future legs remain separate; missing shapes are never connected by a guessed straight line.

This closest-point trim is a discovery approximation, not a truck map-matching or route-progress certification. A looping/off-route fix still needs the real road preview. Shared per-leg 20,000-point/1 MiB and aggregate 50,000-point/2 MiB limits remain unchanged.

A pickup within the truck range can qualify when route geometry is incomplete. A pickup within a validated future portion can also qualify. Outside both available portions, missing geometry returns `PICKUP_SEARCH_UNAVAILABLE`, not a false claim that it is certainly outside the entire route. Complete validated geometry yields `PICKUP_OUTSIDE_SEARCH_RANGE` for an exact request outside both ranges. Replan/refresh the route or GPS before retrying unavailable proximity.

## Discovery, pagination and permissions

`GET /api/v1/fleet/pooling` retains business-scoped truck and opportunity discovery. `searchTripId` applies pickup filtering for one current owned trip while leaving the truck-selection page available. Existing `tripId` filters the exact truck and also supplies the search subject. A selected truck absent from the current page is fetched explicitly under the same business/assignment rules. It cannot borrow another Fleet's trip/GPS.

Before selecting a truck, results describe commercial/packing availability only; `pickupSearch.status=SELECT_TRIP_REQUIRED` explicitly means distance is unassessed. Fleet requires a truck before selecting a load. Once selected, PostGIS proximity filters and ranks eligible visible rows **before** LIMIT/OFFSET, using the existing consignment-origin geography/GiST index where the planner selects it. No road-provider requests happen in discovery.

An exact `requestId` bypasses geographic list exclusion and ignores page offset so an older selected request receives its actual blocker, including out-of-range, unavailable geometry, hidden state, packing, price or assignment state. It does not bypass tenant RLS/visibility or become claimable. Hidden/restore and accepted-own-load rules remain unchanged. Responses expose distances and fix age/accuracy, not raw discovery GPS coordinates or private hashes.

## Preview, claim and Fleet recovery

For ADD, the same PostGIS assessment runs before road-provider work in preview and again in each claim context, including the locked transaction. Direct API calls cannot bypass distance by avoiding the list. The V5 pickup-search snapshot binds metric/radius, current GPS identity/coordinates/time/accuracy, saved road/completion state, cargo/vehicle and accepted prices. Configuration, GPS or route changes reject the old preview. REPLAN/REMOVE retain their existing recovery policies rather than introducing a new-load proximity gate.

Actual road approach, insertion distance/time, all affected delivery/pickup windows, per-leg capacity, cargo/vehicle compatibility, physical access review, subscription and fixed-price acceptance remain mandatory. No arbitrary extra-distance/time allowance or automatic price change is added. The existing bounded route search, routing budgets/cache and two-minute preview lifetime remain in place.

Fleet keeps actor/business-keyed queries, resets load pagination/selection when the truck changes, and offers **Refresh pickup search** after the Driver uploads a valid fix. A changed search policy/fix/proximity or failed search retires the visible old preview/review; an uncertain claim retains its original body/key for safe reconciliation. Refresh does not automatically spend another provider calculation for the same selected pair; the user can explicitly recalculate.

No database migration, new grants, paid service, Driver native API or dependency is required. Hosted activation remains separate from local evidence and independent Rohan QA.

References: [PostGIS ST_DWithin](https://postgis.net/docs/ST_DWithin.html), [ST_Distance](https://postgis.net/docs/ST_Distance.html), [ST_LineSubstring](https://postgis.net/docs/ST_LineSubstring.html), [remaining-route pooling](remaining-route-pooling.md).

Independent [Rohan QA](https://trello.com/c/bpcCT6l1) remains in Review after implementation, with actual-device GPS, real directed roads and hosted acceptance tracked separately.
