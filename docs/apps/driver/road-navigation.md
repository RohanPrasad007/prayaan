# Driver road geometry and current-stop navigation

Implementation: Lakshay. Independent Android QA: Rohan.
[Implementation card](https://trello.com/c/fyq1dxp8).

## Road and GPS authority

`ApiTripRepository` preserves trip version and ordered `legs[].road_geometry`
from the authorized trip response. Complete valid GeoJSON LineStrings are drawn
in sequence. Coordinates change from GeoJSON longitude/latitude to Leaflet
latitude/longitude only at rendering. Missing/invalid legs show an unavailable
route; the map never substitutes a straight line or recalculates a provider route.

A truck point requires a valid real GPS observation and capture timestamp.
Missing GPS does not become a midpoint or invented accuracy. The last observation
is labelled with its timestamp and accuracy; the circle radius uses metres
exactly. GPS capture/upload and offline queue confirmation remain separate.
An external map's blue dot does not establish uploaded VT telemetry.

Active Trip and navigation read stored GPS through the existing authorized
`GET /api/v1/driver/trips/:tripId/location`, validating both Driver and trip.
The shared GPS panel distinguishes OS permission, fresh acquisition, uploading,
durably queued data and actual server confirmation. Capture age and reported
accuracy stay visible even when uploaded data is stale/coarse. Retry never
replaces capture time with upload time. Sync Queue uses the original queued event
and only shows Uploaded after acknowledgement; a new failed attempt retires the
prior success label. See the [14 December implementation and evidence](../../testing/ux/driver-gps-connectivity/verification.md)
and [Rohan's independent acceptance](https://trello.com/c/jrhwuyMg).

Labels are JSON-escaped and inserted through `textContent`. WebView/script/tile
failures show an unavailable state. Native map failures expose Retry; the web
iframe displays its own tile-failure notice. Leaflet and OSM attribution remain
visible. Network assets require connectivity: there is no offline tile pack or
prefetch. Follow the [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/)
when selecting providers or proposing offline maps.

## Navigation and refresh

Active Trip opens navigation with its selected trip ID. Before departure, an
ordinary trip targets pickup; after departure, delivery. Pooled navigation uses
the authorized `pool-execution.nextStop` for the same trip version. Missing,
completed or mismatched stop context never falls back to the final destination.
Server-issued replacement stops are read afresh; no return stop is invented.

The 11 December [handoff fix](https://trello.com/c/QNJOsfTT) makes **HANDOFF SHEET →** use the same guarded handler as **NAVIGATE (MAPS)**, passing the actual `trip.tripId`. The duplicate Navigation Handoff Sheet entry was subsequently removed with the entire Corridor Screens card in the [action cleanup](../../testing/driver-active-actions-2026-12-11.md). The retained controls still reload the authorized current stop and never choose a different assignment. The earlier [acceptance record](../../testing/driver-navigation-handoff-2026-12-11.md) records its original two-entry revision; Android acceptance remains independent.

Refresh runs on focus and on request. Each launch rereads assignment/trip and
pooled execution. Changed version, ID or address requires review and another
deliberate launch. Missing/invalid coordinates block launch rather than searching
for a city centre. Account changes remount the screen and invalidate pending work.

The visible snapshot includes its checked-at time. It is not persisted as an
offline authorization grant; launch requires online revalidation. Google uses an
HTTPS directions link; iOS also offers Apple Maps when supported. External routing
is not truck-certified and does not confirm arrival or change VT trip state.

## Related location surfaces

Incident and SOS show booked journey context separately from a real GPS fix,
with a link to current-stop verification. Help supports an explicit trip ID
and a current-stop link. Personal/profile/KYC addresses never supply live GPS.
These displays do not alter alert/support payload authority or guarantee delivery.
Trip documents retain authorized booked snapshots and their existing private
cache/expiry rules; refreshing navigation does not rewrite issued documents.

## Acceptance

Local implementation checks on 10 December: 291 Driver tests in 51 suites,
typecheck and web export passed. Lint passed with zero errors and 197 warnings.
The later route-version guard also passed the 10 focused navigation tests.
Independent [Rohan QA](https://trello.com/c/EEyCc6o9) remains in Review.

Focused tests cover coordinate order, missing/invalid geometry, pickup versus
drop, pooled version/stop checks, hostile text, simulated GPS exclusion, accuracy
radius, launch refresh and account changes. Run Driver typecheck, lint, Jest and
web export. Record actual results in the PR.

Rohan must test a matching Android build: denied GPS, stale/low-accuracy fixes,
missing/reversed coordinates, identical city names, map/tile failures,
offline/reconnect, reassignment, pooled insertion, account switch, and cold start
versus Fast Refresh. Record the APK and API revisions. Local tests do not establish
device GPS, external-map behavior or hosted acceptance.

## Long-route geometry and recovery

The [shared geometry policy](../../architecture/road-geometry-limits.md) sets bounded full-line read/save/render limits and documents provider errors, cache upgrades and exact-trip recovery. Driver uses canvas; actual Android acceptance remains separate.
