# Operational gates, road routes and telemetry

**Current branch:** saved locations, confirmed selected-version booking snapshots,
listing-create/checkout pin selection, provider road routes, platform pricing and
two-order insertion are implemented. [Pre-handover gate reapproval and legacy
route remediation](booked-gate-corrections.md) now provide explicit audited
correction paths. No automatic historical migration occurs. Read
[current pooling](../domain/pooled-freight.md) before interpreting a legacy route.

Fleet now exposes [operating bases, corridor editing and the complete road-data rollout](fleet-operating-corridors.md). Canonical corridor snapshots are separate from immutable booked gates; their endpoint radius is never shown as road distance.

## Location identity and provenance

`business_locations` owns business-scoped gate identity;
`business_location_versions` retains edits. User confirmation creates a
`USER_CONFIRMED` version; it is not a geocoder, postal, legal-address or truck-access
certificate. API objects use latitude/longitude, while GeoJSON and Android
emulator `geo fix` use longitude/latitude. A broad India coordinate bound is
validation, not proof of a precise physical gate.

Listing origin and checkout destination accept `{locationId,version}` for the
correct business/kind. The API resolves these inside the booking transaction and
copies address, coordinates and provenance into the consignment snapshot.
Wrong business/kind, stale version or unconfirmed selection is rejected. Editing
the saved location does not move an already-booked order.

| Surface                    | Implemented source/path                                                                          | Remaining boundary                                           |
| -------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ |
| Listing creation           | `features/locations/operational-pin.tsx` via create-listing dialog; saved PICKUP_GATE snapshot   | Other edit/legacy text surfaces must not invent confirmation |
| Checkout and conversion    | Destination selector and server resolver in orders/offers/RFQs; explicit pre-handover reapproval | Live rerouting remains blocked after handover                |
| Initial Fleet route        | Booked gates, road preview/commit and operator suitability/fit review                            | Car-profile geometry is not truck certification              |
| Travelling insertion       | Uploaded trip GPS → ready pickup → both remaining drops, saved route preview and atomic claim    | One addition only; stale/unavailable input blocks matching   |
| Driver navigation          | Booked route stops and separate GPS pings                                                        | Google Maps location is not uploaded VT telemetry            |
| Documents/messages/history | Immutable booked snapshots                                                                       | Later profile/location edits cannot rewrite issued history   |
| Search/PIN/reverse label   | Attributed Geoapify or ORS/Pelias suggestions, manual confirmation                               | Nearby suggestions are not verified warehouse gates          |

The old `booking-location.ts` planning-window fallback and legacy `route/demo`
remain distinguishable from provider-backed pilot distances. They cannot certify
road distance or satisfy the pilot's verified-geometry requirement. Route-stop
contradiction checks preserve booked city/address/PIN/coordinates/version where
available. Existing city-only history has only that evidence; never silently
replace it with a city-centre pin or rewrite a completed trip.

## Road and budget handling

API-side `GEOAPIFY_API_KEY` is preferred when configured; ORS/Pelias is an explicit
alternative. The provider's car profile means `truckSafe:false`. Store provider,
profile, observation time, geometry, metres/seconds and versions. Missing valid
geometry prevents pilot assignment even if some distance response exists.

VT's shared database guard caps Geoapify at 2,900 reserved credits per UTC day
and four requests/second after migration 156. Two-point routing conservatively
reserves 21 credits; proven successful excess is settled using the implemented
provider cost formula, and failed requests keep their conservative reservation.
Preserve the counter when changing limits. This guard is not a billing guarantee;
check actual provider usage, credentials, attribution and current plan terms
before release. Search/reverse results remain suggestions. Manual confirmed pins
remain useful when search is unavailable, but cannot fabricate an unavailable
road route.

## Evidence and remaining migration

The 7 December location/provider audit recorded a real-provider smoke and two
legacy Delhi/Jaipur route discrepancies; those dated records did not authorize
rewriting completed business history. The 9 December
[pilot evidence](../testing/pooling-e2e-results-2026-12-09.md) records later
routing, geometry and budget fixes. Neither proves every rural gate, truck
restriction or current hosted deployment.

Booked pickup/delivery corrections now require affected-business reapproval
before handover. Arbitrary live route changes and physical accessibility
certification remain outside that workflow.
See [packing capacity](packing-capacity.md) and the [API reference](../api/endpoint-reference.md).
