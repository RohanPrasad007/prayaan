# Road geometry, cache upgrades and dispatch recovery

Implementation: Lakshay. [Implementation card](https://trello.com/c/G1m9aOtD). Updated 12 December 2026.

The old 4,000-point limit rejected a valid 4,077-point provider response. VT now preserves the original ordered provider line under bounded limits. It does not thin points, invent geometry, derive freight distance from a display line, change booked gates or certify car-profile routes for trucks.

## Shared limits

`@vt/api-contract/road-geometry-policy` is a runtime subpath; its root remains type-only. API validation, OpenAPI, Fleet and Driver use the shared values.

| Scope                          | Bound                                                 |
| ------------------------------ | ----------------------------------------------------- |
| Normalized leg                 | 20,000 points and 1,048,576 serialized bytes          |
| Complete saved/remaining route | 50,000 points and 2,097,152 serialized geometry bytes |
| Directed input                 | Existing 2–6 stops, at most five legs                 |
| Raw provider response          | 4,194,304 streamed bytes before JSON parsing          |

Normalized geometry contains only finite numeric pairs and ASCII property names, so JSON length equals UTF-8 bytes. Unknown provider properties are not saved. The raw response cap also applies without Content-Length. These limits are application safeguards, not an Android performance guarantee.

Only LineString or a MultiLineString containing exactly one line is normalized. Each point has exactly two finite numbers, longitude67–99 and latitude5–39. Start/end must be within1km of their respective booked gates. Reversed, foreign, disconnected and multi-line input remains invalid. Driver/Fleet readback rejects malformed or oversized shapes. Driver uses Leaflet canvas while retaining every input coordinate.

`app.route_legs.road_geometry` is already JSONB with provider/profile/time/reviewer/version provenance. No applied SQL migration contains the old point cap; no migration or historical checksum change is needed.

## Lookup and cache contracts

`roadRoute(origin,destination)` intentionally permits a measured summary for existing estimates and previews. Commit and active pooling use `{requireGeometry:true}`. Directed plans validate required geometry and aggregate budgets before writes; pooling bounds both the stored and remaining chosen legs while retaining directed alternatives and current-stop/capacity rules.

Valid full Redis entries retain their exact-coordinate hashed keys and six-hour validity. A required lookup cannot use a summary-only entry: it refetches through normal accounting and upgrades the cache when geometry succeeds. There is no blanket cache flush.

Within each API process, identical required lookups share one promise and retain success/failure for30seconds after completion. The map prunes expired entries, caps at500 entries/eight in-flight lookups and evicts completed results to retain at most8MiB of serialized route data. This also works without Redis, but is not a distributed lock. Shared daily provider accounting remains the cross-instance spend guard. Full Redis hits make no provider request/reservation. Geoapify attempts reserve credits and settle measured distance when a valid summary exists, including rejected geometry. Unreadable responses retain the conservative reservation. Configured ORS fallback remains available.

## Errors and dispatch outcome

| Code (503)                   | Recovery                                                                                      |
| ---------------------------- | --------------------------------------------------------------------------------------------- |
| ROUTE_GEOMETRY_UNAVAILABLE   | Geometry absent; check gates and retry later                                                  |
| ROUTE_GEOMETRY_INVALID       | Invalid shape/range/direction/endpoints; review gates or contact support                      |
| ROUTE_GEOMETRY_TOO_LARGE     | Leg/route/raw response bound exceeded; administrator review rather than unchanged rapid retry |
| ROUTING_BUDGET_EXHAUSTED     | Existing daily allowance refused request; wait for reset or configure another provider        |
| ROUTING_PROVIDER_THROTTLED   | Upstream429 or local lookup capacity full; retry later                                        |
| ROUTING_PROVIDER_UNAVAILABLE | Timeout, transport/provider outage or unreadable response; retry later                        |

The road-save endpoint keeps Fleet ownership, version, cargo, booked-address, vehicle-state, schedule, capacity and affirmative operator/cargo-fit review checks. Provider calls stay outside the save transaction; authoritative state is locked and checked again before insert. Invalid required geometry cannot save a partial route or begin assignment.

Fleet preserves backend code and request ID. After a failed road response, it rereads the exact authorized trip. An exact saved plan resumes assignment; an unmatched plan reports its trip ID and that the requested route is not saved. Failed readback reports `ROUTE_SAVE_UNCONFIRMED` and an unknown outcome. Both failure messages state assignment was not attempted by that operation, avoiding claims about concurrent actors. Driver/vehicle selections, schedule and confirmations remain mounted for deliberate retry; eligible existing trips are recovered.

## Evidence boundary

See [verification](../testing/long-route-geometry-2026-12-12.md). Synthetic geometry is test data, never a production fallback. The reported trip was inspected read-only: Planned/version1, zero legs/assignments, no planned vehicle. It was not modified.

Actual participant dispatch and Android WebView/current-stop navigation remain Rohan QA. Hosted activation remains the separate13December gate. No environment variable or third-party dependency is added.

Fleet [interactive route maps](fleet-route-map.md) render saved routes beyond the initial five-leg planning bound under the shared aggregate limits. The previous five-leg display cutoff is removed; missing/invalid/overflow shapes have explicit states and are never joined.
