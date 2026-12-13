# Long-route geometry verification — 12 December 2026

[Implementation](https://trello.com/c/G1m9aOtD). [Policy and error contract](../architecture/road-geometry-limits.md).

The exact prior provider response was not available as a sanitized file. Tests use an explicitly synthetic curved4,077-point line with the reported snapped Bhiwandi/Changodar endpoints. Every point survives normalization, JSON serialization/cache and Driver reading. This is not evidence of a fresh provider call.

## Render evidence

Chromium at390×844 rendered actual Driver HTML with Leaflet1.9.4 canvas. Public OSM tiles were replaced with controlled tiny images; this is not a tile load test or offline map support. Polylines retained every coordinate.

| Coordinates | Legs | HTML bytes | Content/render wait              |
| ----------- | ---- | ---------- | -------------------------------- |
| 4,077       | 1    | 158,950    | 7,668ms including first CDN load |
| 20,000      | 1    | 771,389    | 268ms, warm assets               |
| 50,000      | 5    | 1,924,540  | 375ms, warm assets               |

These are one local desktop Chromium run at a mobile viewport, not Android performance guarantees or routing latency. The bounded geometry leaves ordinary metadata headroom below a4.5MB response envelope, without promising safety for arbitrary extra fields.

## Automated coverage

Geometry/provider/planner tests cover4,077points,20,000boundary, aggregate and raw streamed size bounds, malformed/reversed/foreign/non-finite input, preview versus commit,429/outage and accounting. Cache tests use controlled Redis mocks for summary upgrades, eight concurrent consumers, full hits without credits and failure backoff. A separate no-Redis test covers timeout coalescing. Live Redis is not configured and is not claimed tested.

Fleet recovery preserves cause/request/trip identity, distinguishes failed readback, prevents assignment after routing failure and reuses eligible partial dispatch. Driver tests retain next-stop/version and real-GPS boundaries. Browser dispatch uses controlled signed-in HTTP responses, not actual participant credentials.

The connected HTTP/RLS test uses synthetic UUID-scoped rows and deterministic4,077-point geometry; cleanup targets only those IDs. Run the database-target guard first. Only `vt-staging` in `tester`, account `akshaytester5280@gmail.com`, project `aqziacloliklfqxvtzjj` is allowed. Do not enable live routing for that fixture or change the reported customer trip.

## Commands

From the repository root:

```powershell
node scripts/check-db-target.mjs
npm exec --workspace=@vt/api -- vitest run src/route-geometry.test.ts src/road-routing.test.ts src/road-routing-geometry.test.ts src/road-routing-no-redis.test.ts src/routing-response.test.ts src/directed-road-plan.test.ts src/active-pool-plan.test.ts --maxWorkers=1 --no-file-parallelism
npm exec --workspace=@vt/api -- vitest run src/active-pooling-http-db.test.ts --maxWorkers=1 --no-file-parallelism
npm run test --workspace=@vt/fleet-owner
npm run test:components --workspace=@vt/driver
npx playwright test --config=tests/e2e/road-map/playwright.config.ts
npx playwright test --config=tests/e2e/web/playwright.config.ts fleet-dispatch-review.spec.ts
```

## Results

| Check                                                          | Result                                                                                                                           |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Canonical API unit command, now including geometry regressions | 441 tests / 81 files passed                                                                                                      |
| Connected synthetic HTTP/RLS long-route and pooling journey    | Passed with 4,077-point JSONB readback, stale-version rejection, missing-shape rollback, two-order insertion and buyer handovers |
| Full Fleet suite                                               | 504 tests / 76 files passed                                                                                                      |
| Full Driver native-component suite                             | 369 tests / 57 suites passed                                                                                                     |
| Fleet production Chromium consent/error/retry journey          | Two passed; retained form, specific routing cause, existing-trip recovery and one assignment                                     |
| Driver HTML canvas checks                                      | Three passed; all 4,077 / 20,000 / 50,000 coordinates retained                                                                   |
| API/Fleet/Driver/contract TypeScript                           | Passed                                                                                                                           |
| Fleet lint                                                     | Passed                                                                                                                           |
| Driver lint                                                    | Zero errors; existing 198 warnings remain                                                                                        |
| API and Fleet production builds                                | Passed                                                                                                                           |
| Android Metro export                                           | Passed, 3,972 modules and 7.5MB Hermes bundle; this is not an installed APK/device test                                          |
| OpenAPI/contracts, dependency and environment checks           | Passed; no new environment variable or third-party package                                                                       |
| Documentation links and Gitleaks                               | Passed                                                                                                                           |

The first connected journey completed its assertions but reported an unexpected connection close afterward, so it was not counted as a clean pass. The rerun passed without unhandled errors and included the new stale-version/no-partial-write checks. An exploratory broad API selection also included an unrelated connected email-auth test that timed out; that selection was stopped. It is not reported as a full-project pass. The canonical unit command and the inspected connected routing fixture above are the verified API scope.

The browser retry test exposed an additional real defect: Fleet's generic `ApiError.code` did not carry `REQUEST_CLOSED`, so recovery needed the structured `backendCode`. The adapter now recognizes that code (and the existing readiness/state equivalents), and both HTTP-shaped recovery tests and the browser retry pass. The fixture also supplies actual stored schedule and Driver-detail responses, preserving the production eligibility checks.

[Rohan's independent QA](https://trello.com/c/vStKvf4p) remains Review/incomplete. Actual account/Android acceptance is separate; hosted activation waits until13December. The originally reported Planned trip was inspected read-only and remains untouched.
