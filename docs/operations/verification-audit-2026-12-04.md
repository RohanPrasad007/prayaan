# VT verification audit — 4 December 2026

> Historical record — current status: [VT status](../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

## Scope

Audited the merged driver redesign at `270798c` and the current tooling
implementation plan. This is local evidence, not a release approval. The
connected browser journeys, disposable database integration suite, and a
matching Android device build are separate gates.

## Local results

Expo Doctor passed 20/20 checks and the driver static web bundle exported.

| Check                                                                       | Result                                                                                                                                                                                                                                                               |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Root typecheck and lint                                                     | Passed; web lint reports one nonblocking invoice-image warning                                                                                                                                                                                                       |
| Root deterministic tests                                                    | Passed: API 54, driver 20, fleet 434, vendor 162, plus UI and DB-target tests                                                                                                                                                                                        |
| API, fleet, and vendor production builds                                    | Passed                                                                                                                                                                                                                                                               |
| OpenAPI, dependency, environment, documentation, and database-target checks | Passed after fixing the stale driver environment check                                                                                                                                                                                                               |
| Controlled local Playwright suite                                           | 21/21 passed; includes auth guards, catalogue recovery, fleet sign-in visual and accessibility checks                                                                                                                                                                |
| Gitleaks Git history scan                                                   | 315 commits scanned; no leaks found                                                                                                                                                                                                                                  |
| npm audit                                                                   | 20 moderate advisories; none high or critical. Do not run automatic fixes that downgrade the current Expo or Jest major versions without review.                                                                                                                     |
| Knip                                                                        | Reports unused files and exports. The driver store barrel, submission guard, and unreferenced swipe control, plus the duplicate vendor Tabs component and direct Radix Tabs dependency, were removed in this slice. Other findings need owner review before removal. |

## Issues found and addressed

The driver mock-mode removal left `env:check` requiring
`EXPO_PUBLIC_USE_MOCK=false`, while the template no longer contained that key.
The checker now examines driver route files as well as `src`, and the obsolete
key was removed from the ignored local driver environment. The Android test
record now describes the old setting as historical.

The unreferenced driver swipe control captured the initial zero-width swipe
distance and stale props. No screen used it. It was removed instead of
preserving an untested future-only gesture path.

Expo's optional driver lint diagnostic found 28 errors and 198 warnings in the
existing app. Most errors concern synchronous state updates in effects; a
separate set concerns unescaped text. This diagnostic is not a root gate yet.
The unreferenced swipe control's ref-during-render error was removed with the
component. Enable a driver lint
gate only after the remaining app findings are fixed in focused slices.

## Still open

A follow-up vendor cart review found invented seller/origin/stock/MOQ values
in the connected adapter and unconditional verification and freight claims in
the cart UI. The cart now uses API-backed values, warns when a saved lot is no
longer orderable, and blocks checkout until the cart is reviewed. Focused MSW
tests cover the response mapping and malformed stock. A signed-in browser
checkout now passes against a disposable PostgreSQL database. A hosted VT
checkout journey remains open.

An API contract follow-up on this date found that the root/CI deterministic
command selected only two of nine route schema test files. The command now
includes the full route test directory, and incident report/update schemas
drive both runtime validation and OpenAPI. The driver incident screen previously
uploaded photos as trip evidence without linking them to an incident. A
follow-up code slice adds a trip/driver-scoped link table, atomic incident
write, and response IDs. It is not deployed. Fresh PostgreSQL 17/PostGIS
migration replay and tenant isolation tests passed locally on a disposable
database. The driver API integration guide states the current photo-viewing
boundary.

Local verification for this slice passed API typecheck, 56 API unit tests,
API build, driver typecheck, 24 driver tests, OpenAPI and documentation checks.
The vendor checkout/cart/order service tests passed (30 tests); the browser
checkout auth guard and connected catalogue search passed (two Playwright
tests). The new opt-in `npm run test:e2e:vendor-db` built vendor web, signed in
a synthetic buyer through the API, added a database lot to the cart, submitted
checkout in Playwright, and verified the unpaid order and totals in disposable
PostgreSQL. The full database suite passed: eight files, 14 tests, including
incident evidence tenant isolation. The shared `vt-staging` database was left
unchanged. An Android emulator ran the current JavaScript bundle in the
installed development client, and sign-in validation rendered correctly; no
authenticated incident photo upload was completed on-device.

A signed-in driver HTTP test then exposed a migration defect: the incident
handler's `FOR KEY SHARE` evidence precheck hid otherwise visible photos under
the runtime role's RLS policy, returning 400 for valid evidence. Removing that
extra lock fixed the request; the evidence foreign key still enforces the
link during insertion. The new test covers a foreign-trip rejection, one
successful linked report, idempotent replay, detail reads, and 12 concurrent
same-key requests that create one additional incident. The expanded disposable
database suite passes nine files and 15 tests. Repeated local runs also exposed
Better Auth's persisted IP rate limit; the test resets that table only when
the database target is loopback. Root deterministic tests, all workspace
typechecks and builds, 21 controlled Playwright checks, and a 20-client local
`/ready` probe passed. The readiness probe issued 254,125 requests in 15
seconds with no 5xx; it measures a simple local DB read, not business writes
or hosted capacity.

A follow-up incident upload test now runs signed-in driver upload intent,
private signed PUT, media completion, `INCIDENT` evidence creation, and report
linking against disposable PostgreSQL with a controlled Storage stand-in. It
also covers missing uploads, wrong MIME, and concurrent completion requests.
The test found that repeating completion after `READY` returned 404 and an
identical evidence retry returned a generic conflict. Both endpoints now
return their confirmed record on an identical retry; conflicting evidence
details still return 409. The Storage stand-in verifies the API boundary, but
does not establish Supabase service availability or native camera behavior.
The separate live private-Storage listing-image lifecycle suite passed four
tests against the VT Storage bucket while the database remained disposable;
the suite removed its synthetic objects. The API race suite passed 33 tests
with local test-only phone OTP delivery and the same Storage configuration.
Running the complete API suite serially with these controlled services passed
43 files and 145 tests, with one intentional skip. Its default parallel mode
had produced OTP rate-limit interference, so the full-workspace API test
command now runs files serially. This is local and service-backed verification,
not a hosted API or Android device journey.

- GitHub Actions cannot start jobs while the repository owner's billing limit
  is locked. Vercel previews were rate limited for the recent PR. Recheck both
  before relying on hosted verification.
- Replay and restore migrations during release rehearsal on the VT target after
  reviewing the local disposable database result; the incident migration has
  not been applied to shared VT.
- Verify signed-in vendor, fleet, and driver flows against the current hosted
  revision. The Playwright tests above use controlled local responses.
- Run the authenticated incident photo journey on Android with an eligible
  driver, assigned trip, and working storage target. The emulator smoke did
  not test camera capture, photo upload, or report linkage. Run connected
  Maestro and physical-device camera, GPS, push, and offline recovery tests.
- Review the remaining Knip findings and migrate the remaining form, Query,
  contract, mock, and observability slices in the
  [tooling plan](../development/tooling-implementation-plan.md).
