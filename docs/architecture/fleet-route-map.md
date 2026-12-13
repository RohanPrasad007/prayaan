# Fleet interactive route map

Implementation: Lakshay, [PR #529](https://github.com/LaKsHaY5280/vt/pull/529). [Task](https://trello.com/c/PkJj32b8). Updated 12 December 2026. [Verification](../testing/fleet-route-map-2026-12-12.md).

## Behavior and scope

Assignments show the saved trip road lines and booked stops in a client-only Leaflet street map. Transport Requests show the explicitly requested current provider reference and available booked endpoints. Operating Areas show the explicitly selected corridor reference and actual operating-base endpoints. These reference calculations remain separate from saved trip routes and approved freight. Pan, zoom and Fit route only change the map viewport.

Each validated provider leg is drawn separately in saved sequence. GeoJSON `[longitude,latitude]` becomes Leaflet `[latitude,longitude]`; missing geometry is never bridged with an invented line. Only GEOAPIFY/drive and OPENROUTESERVICE/driving-car records with authoritative distance/time/provenance are drawn. Provider distance/time remains server data rather than a measurement of the displayed polyline.

Numbered markers follow booked stop order: green square pickups, blue circle deliveries. Popups use DOM text nodes, never interpolated address HTML. The visible ordered stop list is usable without interacting with the map; missing pins remain labelled and are never geocoded or guessed. Detailed provider/version and gate-confirmation provenance is expandable. Identical endpoint coordinates remain valid and fit is capped at zoom 15.

The map fits route and known stops with padding. Its minimum height is 320px (384px on wider screens), ResizeObserver invalidates changed dimensions, and Fit route restores the full view after panning. Keyboard navigation and zoom controls remain enabled; wheel zoom is disabled to preserve page scrolling. Map layers are replaced on data/version change and the instance/listeners/resize observer are removed on unmount. Actor/business-keyed parent queries and workspace remounts preserve existing privacy boundaries.

## Limits and failure states

The obsolete five-leg display cutoff is removed: initial road planning is bounded to five legs, while repeatedly pooled saved routes can legitimately contain more. Rendering still enforces the shared per-leg 20,000-point/1 MiB and aggregate 50,000-point/2 MiB budgets. Overflow drops geometry with an explicit notice while retaining readable stops and authoritative totals. Invalid/reversed/nonfinite/outside-India coordinates are not plotted. No geometry and no pin leaves readable details instead of an empty pretend map.

An import/renderer failure displays a map-unavailable message; a tile failure displays a separate street-tile message while keeping saved lines and markers. Neither changes a route, gate, price, distance, assignment or dispatch state. No offline tile cache, prefetch or service-level guarantee is introduced.

## Dependencies and tile service

Fleet explicitly declares Leaflet 1.9.4 and @types/leaflet 1.9.23, matching the centrally managed Vendor versions. Leaflet is imported only after browser mount; its stylesheet is bundled by Next. No environment variables, migration, API contract or paid key is required. The current Fleet Next/Vercel configuration has no CSP that blocks the existing HTTPS tile endpoint; any future CSP must permit tile images without relaxing script execution.

The default street layer uses `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, visible OpenStreetMap attribution and an ordinary browser Referer (`strict-origin-when-cross-origin`). Browser HTTP caching is preserved; there is no proxy, cache-bypass, bulk download or prefetch. This public service is best effort and may restrict heavy use. A different tile provider would need an explicit integration change; this implementation does not promise unlimited free hosting.

References: [Leaflet 1.9.4 API](https://leafletjs.com/reference-1.9.4.html), [OSM tile usage policy](https://operations.osmfoundation.org/policies/tiles/), [shared geometry policy](road-geometry-limits.md).

Independent [Rohan QA](https://trello.com/c/rhn4QuFb) remains in Review after implementation; the [verification record](../testing/fleet-route-map-2026-12-12.md) separates local browser evidence from the reported signed-in trip and hosted activation.
