# Fleet route map verification — 12 December 2026

[Implementation](../architecture/fleet-route-map.md), [implementation card](https://trello.com/c/PkJj32b8), [Rohan independent QA](https://trello.com/c/rhn4QuFb).

## Evidence

- Full Fleet suite: **549 tests / 83 files** passed. A final operating-base address normalization check was then added; the focused model, renderer, request-isolation and canonical-road suites pass **22 tests / 4 files**. This is an additional test after the full run, not a claim that the full suite was rerun again.
- Checks cover eight-leg saved order, correct coordinate conversion, 4,077-point geometry, shared aggregate overflow, reversed/nonfinite/outside pins, missing middle legs, identical endpoints, actual base street-address labels, safe popup text, layer replacement, Fit route, resize cleanup and tile-error recovery. Request identity changes clear the previous map/calculation state and require another explicit calculation.
- Production-browser suite: **4 journeys passed** for owner/member Operating Areas and desktop/mobile saved Assignment maps. After adding a six-leg route containing a 4,077-point leg, **both map journeys passed again**. They verify numbered markers, separate path counts, zoom/keyboard pan/Fit route, route-version replacement, responsive resize, readable stops, Axe accessibility and no API writes or repeated route fetch from viewport controls.
- Desktop Chromium loaded actual OSM street tiles; saved road lines and authorized API responses were controlled fixtures. Mobile deliberately aborted tile requests and retained saved lines/markers with a visible outage message. The actual tile response is evidence of local provider reachability, not a guarantee of service availability or hosted acceptance.
- Fleet production build, typecheck and lint pass; centrally managed dependency versions match across seven workspaces. All 341 Markdown link checks and the staged/committed secret scans pass. Leaflet/types are explicitly declared for Fleet at existing managed versions. No database, API contract or environment-variable change.

## Independent acceptance

[Rohan QA](https://trello.com/c/rhn4QuFb) is actually assigned to Rohan in Review and remains incomplete. Verify the reported signed-in Bhiwandi/Sachin/Vadodara/Changodar assignment with its real saved geometry; repeat Request and Operating Areas references, business/account switching, touch/keyboard, tile outage/recovery and current hosted-build identity. Controlled fixtures do not establish that real-trip acceptance.

Implementation: [PR #529](https://github.com/LaKsHaY5280/vt/pull/529). Hosting remains deferred under the existing Vercel account restriction. No deployment or database write is part of this change.
