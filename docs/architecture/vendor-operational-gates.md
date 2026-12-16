# Vendor operational gates and interactive address selection

Implementation: [Vendor map/address card](https://trello.com/c/5eXjiWCx).
Independent acceptance: [Rohan QA](https://trello.com/c/4EoBa7W0).

## Shared picker

The Profile location library uses a search-first workspace with separate retained
pickup/delivery drafts, readable confirmed-location cards and optional friendly
labels. Search opens the entrance map without confirming anything; manual
coordinates remain Advanced. Setup mode keeps the account/contact workspace
behind its normal Profile link. Save success requires matching confirmed server
readback, and lost responses retain existing retry keys. No new gate-count rule
or mutation of an existing booked address is introduced. See the
[UX verification and unrun acceptance](../testing/ux/saved-gates/verification.md).

`OperationalPin` stays mounted while city/address text changes. Its identity is
actor + selected business + gate purpose; a real scope change clears the binding
and retires pending replies. The saved selector loads the current business's
latest locations and offers only confirmed, pinned, same-purpose gates. Selecting
one fills city/address/coordinates and carries its exact location ID and version;
it does not create another location. The API validates that version again when
the selection is used. Retry a failed saved-library read or confirm a new gate.

Find an address debounces for 450ms after at least four characters, caps the
provider query at 160 characters, aborts obsolete reads and exposes keyboard
reachable suggestion buttons. Selecting a result fills its text, coordinates and
provider city where available. Missing city remains a manual field; no parser
guesses a city from a formatted label. Provider suggestions never imply an actual
gate or official postal-address verification. Existing cached results without
the optional city remain valid and use the manual city field.

The optional map dynamically imports Leaflet 1.9.4 in the browser. OpenStreetMap
tiles load only after opening it. The initial India viewport is not a selected
gate. Click or drag the marker, then reverse-geocode the chosen coordinates.
Nearby text may fill city/address, but never moves the pin to the provider's
nearby result. A newer map/manual/text/scope edit retires an old reverse reply.
On provider failure retain the chosen pin and require manual address/city.
Expandable manual coordinates remain available if map import, tiles or geocoding
fail. Keyboard users can search/select or enter coordinates without dragging.

Visible OSM attribution, HTTPS tiles, browser caching and an origin-bearing
referrer are retained. No prefetch, bulk/offline tile download, routing-from-city
centre or paid tile API is added. Map access is best effort; it has no SLA.
References: [Leaflet stable API](https://leafletjs.com/reference-1.9.4.html),
[OSM tile policy](https://operations.osmfoundation.org/policies/tiles/).

New gates require a deliberate confirmation after checking the actual entrance.
The separate create/confirm operations retain unchanged idempotency keys on lost
replies. A delayed confirmation cannot bind to edited text or a retired account.
No private gate text is stored in browser persistence by this picker.

## Address surfaces

| Surface                                          | Binding and effect                                                                                                                                                                                                                            |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create listing                                   | Confirmed pickup gate; editing city/address clears the selection.                                                                                                                                                                             |
| Edit listing                                     | Explicit Save listing pickup gate calls the existing origin endpoint. New bookings use it; existing shipments keep their snapshots.                                                                                                           |
| Create RFQ                                       | Optional confirmed delivery planning gate. The server resolves it and stores a snapshot in item specifications; free-form specifications cannot self-certify a gate. Text-only RFQs remain allowed.                                           |
| Submit supplier quote                            | Optional confirmed pickup gate, persisted on the bid. An entered pickup address requires a confirmed selection rather than being silently dropped. Blank legacy pickup remains supported.                                                     |
| Accepted offer / awarded RFQ / standard checkout | Existing shared DestinationSelector now uses the complete picker and preserves private receiver confirmation. Preview scope includes the chosen version; changing it invalidates freight readback. Existing booked orders reopen as recorded. |
| Profile / onboarding                             | Separate pickup/delivery gate library. Newly confirmed business onboarding opens Profile for gate setup; no gate mutation is attempted before membership exists.                                                                              |
| Booked origin/destination changes                | The same picker supplies the proposed version. Existing consent, consignment version, owner, handover and freight reapproval workflow remains mandatory. No direct edit of a booked snapshot.                                                 |

Legal, billing, tax addresses and shipment contact phone defaults remain separate.
Read [booked corrections](booked-gate-corrections.md) for the apply/reapproval and
pre-handover limits. This UI does not bypass them or silently accept changed freight.

## Minimal API/storage extension

Geocode responses add optional provider city, preserved through validated cache
readback. Existing routes, provider budgets and caches remain in use. The picker
does not call a public Nominatim endpoint or expose provider credentials.

RFQ create accepts optional saved `destination`; bid create accepts optional saved
`origin`. Both use `bookingLocationSnapshot` inside their transactions with the
correct participant business and gate purpose. Migrations 181/182 add nullable object
`app.rfq_bids.origin_location`. No old bids or bookings are rewritten. Bid readback
shows the stored pickup address. Awarded conversion validates the stored source
location ID/version through a narrow participant-only function, rejecting changed/unconfirmed gates before using that origin
for booking/freight. Legacy bids without an override keep listing-origin behavior. Freight preflight resolves the accepted bid from the authenticated Buyer's
award and uses that same current pickup snapshot for road pricing. It does not
price from listing origin and later substitute a different booked gate. The
provider read runs outside booking locks; the existing locked conversion gate
and exact freight-binding checks still run before commit.

The narrow `app.rfq_bid_pickup_is_current(uuid)` function accepts only an awarded,
accepted bid belonging to the actor's buyer/seller business and returns a boolean.
It locks/checks the current seller gate without granting the buyer access to the
seller's saved-location library. Missing/outsider/stale cases fail closed. Runtime
startup preflight requires its execute privilege. Migration 181 adds storage;
migration 182 adds this restricted cross-party validation.

Migrations 181/182 were rehearsed and rolled back, then applied through the guarded
runner to canonical `vt-staging` / `tester` / `akshaytester5280@gmail.com` /
`aqziacloliklfqxvtzjj`. Applied historical SQL remains unchanged. No env key or
credential handoff change is required; install pinned dependencies with `npm ci`.
Deploy matching API/Vendor code after the existing 13 December hosting gate.

See [test evidence and acceptance boundaries](../testing/vendor-operational-gates-2026-12-11.md).
