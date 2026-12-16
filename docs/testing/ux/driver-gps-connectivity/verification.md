# Driver GPS and connectivity verification — 14 December 2026

Implementation: Lakshay. [Implementation card](https://trello.com/c/JIps8fxy).
Independent [Rohan QA](https://trello.com/c/jrhwuyMg) is assigned in Review;
implementation completion does not certify Android acceptance or a 10/10 UX score.

## Delivered behavior

Active Trip, current-stop navigation and GPS entries in Sync Queue share one
presentation of permission, acquisition, upload, durable pending storage and
confirmed upload. Permission alone never means a fix exists. A new attempt retires
the preceding success label, and a failed attempt cannot retain an uploaded badge.
Denied/disabled location exposes device Settings; queued or failed uploads expose
Sync Queue. Capture still uses the existing foreground high-accuracy listener and
20-second acquisition limit; no new capture or accuracy policy was introduced.

Observation time, age and reported accuracy come from the actual fix. Invalid or
future observations are rejected; unknown accuracy remains unknown and zero stays
zero. Stale and simulated observations are explicitly identified. Queue entries
use the event's capture timestamp, never queue creation or replay time. Map tile
failure has its own retry and does not change or upload the GPS observation.

Trip reload and navigation use the existing authorized, no-store
`GET /api/v1/driver/trips/:tripId/location`. The client checks trip and Driver
identity and the original capture data. A missing/malformed/foreign response
cannot become an empty-success read. Only explicit `latest: null` means the server
has no saved observation. Direct uploads require the exact accepted event count;
an HTTP response without this acknowledgement cannot become Uploaded. Normal
durable replay retains its existing acknowledgement and idempotency rules.

Account/trip retirement guards reject late reads, prevent retired captures from
starting writes and remount the queue for the actual Driver. Double replay is
locked. Delayed discard/clear confirmations recheck the current account. Existing
assignment, duty/KYC, route-version, outbox and external-map launch gates remain.
The current-stop layout separates destination context, GPS and the main launch
action; refresh is secondary. EN/HI/KN copy uses the existing typed catalogs.

No API contract, dependency, environment variable or database migration changed.

## Local evidence

| Check                                   | Result                                                          |
| --------------------------------------- | --------------------------------------------------------------- |
| Full Driver Jest                        | 81 suites, 577 tests passed                                     |
| Driver TypeScript                       | Passed                                                          |
| Driver ESLint                           | Passed, zero warnings/errors                                    |
| Driver and workflow localization guards | Passed                                                          |
| Expo web export                         | Passed                                                          |
| Controlled web screenshots              | Mobile 390 × 844 and desktop 1280 × 900; no horizontal overflow |

Tests exercise permission/acquisition/upload separation, previous success followed
by failure, missing/inexact acknowledgements, actual capture timestamps, stale and
coarse fixes, simulated/invalid/future data, foreign trip/Driver readbacks, account
retirement, queue confirmation states, map failure/retry and all three catalogs.
Existing fresh-device capture and duplicate-action regression tests also pass.

The browser fixture restores a controlled Driver session and intercepts API GETs
with synthetic trip/location data. Non-GET API requests are blocked and asserted
absent. It uses a stale fix with 1,800 m accuracy to show that an uploaded fix is
not necessarily current or precise. No live telemetry or customer data was written.
The before images use navigation source from main `a598ee7a`; the after images
use this implementation. These are scoped exported-web comparisons, not Android
screenshots or certification of the whole original release.

| Width   | Before                       | After                      |
| ------- | ---------------------------- | -------------------------- |
| Mobile  | [Before](before-mobile.png)  | [After](after-mobile.png)  |
| Desktop | [Before](before-desktop.png) | [After](after-desktop.png) |

## Independent acceptance still required

No Android device was attached for this revision. Rohan's card covers the matching
build on a physical device and emulator: permission denial/settings, a newly
injected fix before/during capture, stale/coarse/simulated fixes, real offline
storage and reconnect/replay, backend rejection after an earlier success, account
and trip changes, failed map assets, font scaling, screen reader and fluent copy
review. Record build/API revisions and PASS/FAIL/NOT RUN evidence there.

The [13 December fresh-device GPS record](../../fresh-device-gps-2026-12-13.md)
is historical capture evidence; it is not a device run of this UI revision.
Hosted verification remains subject to the existing deployment/account gate.
Local tests and exported-web screenshots do not establish native permissions,
actual provider delivery, real connectivity recovery or independent acceptance.
