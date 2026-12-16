# Release rehearsal and remaining gates

## Historical local gate snapshot — 2 December 2026

At commit `6f31d9d`, after PRs #144–#148, root typecheck, dependency version,
OpenAPI, documentation, and deterministic tests passed. Root lint passed with
nonblocking existing warnings. The root tests included 39 API unit tests,
121 driver legacy cases plus eight native component tests, 427 fleet tests,
120 vendor tests, three shared UI tests, and four database-target guard tests.
The guarded database integration run passed 13 tests against
`aqziacloliklfqxvtzjj`. Fleet and vendor production builds passed locally.
Three local-mode Playwright fleet checks passed: sign-in/read/create,
accessibility, and a desktop visual baseline. These checks do not establish
a signed-in connected web journey. The Android flow was not rerun: no emulator
was connected and Maestro was not on this workstation's `PATH` at the time.
The `vt-api` staging-branch `/health` and `/ready` endpoints returned HTTP 200.

GitHub's `main` rule had zero required check contexts at that snapshot. An
Actions run could not start because of the account spending lock. On
4 December, all nine workflows were disabled for the exhausted budget; see
[project status](../status.md) and the
[tooling implementation plan](../development/tooling-implementation-plan.md).

## Earlier rehearsal evidence

The disabled CI workflow is configured to replay all checked-in migrations against an
isolated PostgreSQL/PostGIS service and run database integration tests. GitHub
Actions could not start those jobs because of the repository owner's billing
limit; the workflows were later disabled on 4 December.
The local workspace typecheck, root tests, API and both Next.js builds,
OpenAPI, environment, dependency, and documentation checks passed on
2026-12-02. The connected API database suite passed all seven files and 13
tests against the `tester` project. A release rehearsal still needs a
separate disposable target, backup/restore exercise, deployed client journey,
and device checks. The `vt-staging` database in the `tester` organization of
`akshaytester5280@gmail.com` has a tested restricted runtime connection.
The fleet assignment detail addition was verified on 2026-12-02 against this
same database: an authenticated fleet owner fetched the new detail route and
an unrelated vendor account received 403. The local API unit suite (39), fleet
suite (424), both affected builds, OpenAPI contract (205 operations), and docs
checks passed after that change. These checks do not replace a hosted signed-in
fleet or Android journey.
Fleet document connected-mode failures now remain visible instead of falling
back to local data. The protected fleet preview has not yet exercised the
updated upload, storage completion, and demo review screens against this target.
Migration 92 (order dispute intake) was applied on 2026-12-02 and its two tables,
four policies, and checksum history were verified. The hosted
`vt-api` Express preview returned HTTP 200 at `/health`, database-backed
`/ready`, and `/openapi.json`; an unauthenticated business request returned 401. Fleet owner and vendor web have fresh protected staging previews built
with API mode and mock mode disabled, respectively. The original driver web
preview remains mock-based. The four-actor API journey described below passed;
connected client UI journeys remain to be tested. See the
[hosting plan](HOSTING_PLAN.md) for deployment states and preview URLs.
On 2026-12-02, the local API owner, runtime, and Supabase URLs were verified
against the `tester` organization's `vt-staging` project
(`aqziacloliklfqxvtzjj`). Its 92 migration records match the checked-in SQL.
The `vt-api` Vercel Preview environment's visible `SUPABASE_URL` and explicit
`VT_SUPABASE_PROJECT_REF` also name this project. Vercel masks its database URLs
in an environment pull. A PR #131 API Preview with the startup target check
reached `READY`; `/ready` returned 200 and an anonymous `/api/v1/me` returned 401. Git `staging` now contains the merged code with the same file tree as
`main`, but Vercel rate-limited its new deployments; the staging aliases still
need a fresh build before they can verify the updated code.
The migration, runtime-role provisioning, and API test scripts now run
`db:target:check` first for remote Supabase URLs. They require
`VT_SUPABASE_PROJECT_REF` and reject a mismatched owner, runtime, or API URL.
The API also validates these three targets at startup before creating database
pools or serving requests. A mismatched hosted configuration fails closed; the
PR #131 Preview exercised the matching case.
Disposable local Postgres remains valid for CI.
Per [ADR 0007](../decisions/0007-one-vt-release-target.md), this database and
the connected `vt-*` services are the single release target for now. The
`staging` name is retained in provider identifiers; it does not imply a second
production stack. Core workflow checks take priority over recovery drills.
The accidental first driver production deployment was paused by the account
owner; its former URL returned HTTP 503. All three temporary web preview
automation bypass secrets were revoked after the route checks.
The paused `vt-driver-web` project was disconnected from GitHub to stop
automatic deployment checks. A separate `vt-driver-web-staging` project was
configured for preview-only static exports, but its first deployment was
blocked by Vercel's requirement to classify a new project's first deployment
as production. It has no deployments and no GitHub connection.

On 2026-12-01, local checks passed for workspace typecheck, API OpenAPI
freshness (200 operations), API unit tests (27), driver tests (110), and fleet
owner tests (374 after the API auth correction). Vendor ESLint completed with
one `no-img-element` warning and no errors. The backend and database CI jobs
passed for staging PR #37. Vercel Authentication was subsequently removed
from the API project for native access; application auth still gates business
routes and worker auth gates internal routes.
An unauthenticated fleet-origin `OPTIONS /api/auth/...` request returned 204
with CORS headers after configuring an `/api` OPTIONS allowlist, while the
browser's subsequent code-dispatch request still failed to fetch. The fleet UI
incorrectly advanced to OTP entry on failure; the API-mode repository now
propagates the error and rejects synthetic demo OTP fallback. Both web apps
now use a server-side `/api/*` proxy with a server-only staging bypass. Direct
browser requests to both same-origin `/api/v1/me` routes returned the backend's
expected 401, and the vendor sign-in route rendered. Those probes predate the
four-actor hosted API journey below. Both temporary API automation bypass
secrets were revoked after the original probes; a separate secret now serves
the web staging proxies.

The protected hosted `/internal/status` endpoint initially reported
`WORKER_NOT_STARTED` with zero queued work. A manual tick returned HTTP 200
with zero processed records; the next status response was `ok` with no alerts.
Supabase Cron has been configured for a two-minute staging schedule with its
URL, CRON secret and API bypass in Vault. The first scheduled run reported
`succeeded` at 07:28 UTC, and `/internal/status` showed a 07:28:04 UTC worker
heartbeat with no alerts. External alert delivery and a failure drill are
still unverified.

Both private Supabase Storage buckets passed signed upload, download, signed
read, and cleanup smokes. The `fleet-documents` bucket rejected a WebP test
derivative as designed; the smoke now uses PNG for that bucket. This verifies
the bucket policy and object lifecycle, not a full authenticated document
review workflow.

The vendor layout used to jitter seeded market changes every 12 seconds,
giving a false impression of a live feed. The staging market copy now labels
the figures as illustrative samples and no longer simulates price movement.
An actual market provider and provenance display remain release gates.

The disabled `Backend` GitHub Action is configured to run `npm ci`, typecheck, build, OpenAPI freshness,
and deterministic API tests on affected pull requests. Its separate database
job prepares an isolated target, replays migrations, provisions the restricted
runtime role, and runs integration tests. These CI checks do not prove a hosted
release or a backup restore.

On 2026-11-30, the driver app passed typecheck, 110 unit tests, Expo Doctor
(20/20), and a local static web export. EAS CLI was not logged in at that time;
it is now linked to `@lakshay52800/vt-driver`. Android and iOS Simulator EAS
builds finished; the Android APK installed and launched on an Android 17
emulator. A real email OTP sign-in then opened the authenticated driver
dashboard with mock mode disabled. Trip actions, offline behavior, and physical
device checks remain open. Corrected Android and iOS Simulator builds then
installed and launched, showing VT branding and an empty sign-in field.
An
exploratory `expo lint` run
reported 36 errors and 228 warnings; Expo's automatic ESLint setup was not
committed. Driver lint is not a passed release check.
The [driver device path](driver-device-testing.md) records the Android emulator,
Expo account, native build, and iOS options. On 2026-12-01 the existing
idempotent seed populated the single VT database with 21 synthetic accounts,
17 businesses, four drivers, and 108 listings; its database ownership and
listing-history checks passed. Its initial local email sign-in probe stalled
and was stopped. The
configured Gmail SMTP credentials also authenticated to IMAP, giving the test
operator a way to retrieve OTP messages without creating another mailbox.
The hosted fleet proxy then sent a real OTP to the synthetic seller alias;
the test operator retrieved it through IMAP, signed in through the proxy, and
received HTTP 200 plus the expected seller business from `/api/v1/me`. This
verified the first hosted email-auth slice. The
temporary fleet Vercel automation bypass used for the probe was revoked;
the project reported zero bypass secrets afterward.
The API project's Vercel Authentication was then disabled for native access.
Direct public `/ready` returned 200; anonymous `/api/v1/me` and
`/internal/status` returned 401.

On 2026-12-01, `scripts/hosted-journey-smoke.py` exercised real email OTPs for
seller, buyer, fleet, and driver against the hosted API. The buyer placed a
synthetic order, accepted a demo freight quote, and paid a demo advance. The
fleet planned a trip and route, uploaded and demo-reviewed all four required
vehicle documents through private Storage, and assigned an activated, on-duty
driver. Seller pickup code, driver acknowledgement and trip start passed. A
resumed run on that same trip accepted a location batch and identical replay;
private loading, unloading, and delivery media uploads and evidence passed.
The driver submitted delivery, verified the buyer handoff code, and the buyer
completed email action confirmation, final sign-off, and demo balance payment.
Order `5274d40a-d60f-44f3-b9ca-554601bf80b7` ended `DELIVERED` on trip
`5b4c5f52-5817-47e4-bd4b-ee36217d6e19`. These are synthetic demo states and
payments, not live verification or money movement. This proves the hosted API
journey, not navigation and offline behavior in the three client UIs.

A second synthetic trip was created on 2026-12-01 for the connected Android
test recorded in `docs/operations/driver-device-testing.md`. The app itself
verified seller pickup and reached server `IN_PROGRESS` after the preload
checklist. Its delivery evidence and OTP screens were exercised, but the mobile
delivery was not counted as complete: image uploads were pending and the
receiver code had not been issued. The remaining hosted API steps were then
run separately through the smoke client against that same synthetic trip.
The separate run completed buyer handoff OTP, email action confirmation,
buyer sign-off, and demo balance payment. Order
`2f955578-ad20-4031-a70b-262b8f3e7923` ended `DELIVERED` on trip
`4869c752-f81b-4e1c-a982-28adc4ed7442`. A hosted read confirmed both
`LOAD` and `UNLOAD` events recorded before that completion.
Do not combine the mobile and script results into a claim that the Android app
completed the delivery journey.

The first checkout attempt revealed that all 108 seeded sample listings lacked
pickup cities. The seed now fills null cities on only its own demo lots; the
repair was applied and a read-only query confirmed 108/108 have a city. Its
verification script now fails if a sample lot lacks one.

## Isolated migration replay

Create a fresh, disposable Supabase PostgreSQL project or database with the roles/extensions required by the initial migration. Put its owner connection URL in `REPLAY_DATABASE_URL` in `apps/api/.env` or the shell. The replay command verifies that the target differs from the development project and has no VT tables or history.

```powershell
npm run migrate:replay
```

Expected: every checked-in migration in `infra/database/migrations/` is applied
and checksum matched. Then create a dedicated runtime role and run the email
integration suite against that disposable database. Do not use a configured
production or development database as the replay target.

The configured development Supabase session pool has a 15-client limit. For a
database test run that must coexist with the local development API, use
`node scripts/test-transaction-pool.mjs` with Vitest arguments. The helper
checks that both configured URLs use the Supabase session pool and swaps only
the child test process to its transaction-pool port. Do not use it for
migrations or server processes.

## Read load and operator status

`GET /internal/status` requires `Authorization: Bearer <CRON_SECRET>` and reports DB latency, the last successful worker tick, pending/dead-letter outbox counts, old pending messages, failed integration jobs and overdue location cleanup. With a configured worker schedule, `WORKER_NOT_STARTED` means no tick has completed and `WORKER_STALE` means the last completion was over 15 minutes ago. Set `CRON_SECRET` in the API and trusted monitor environment, then run `npm run status:operator` with optional `STATUS_BASE_URL`. The endpoint stays hidden (404) when no secret is configured. Poll it from a trusted monitor every minute; alert on a non-200 response or a nonempty `alerts` list. Do not put the bearer token in a browser client.

On 2026-11-02, a local protected status probe detected a delayed development
outbox, three bounded worker ticks cleared 44 events, and the next probe
returned zero alerts. This verifies the local detector and worker path, not an
external production alert destination.

For a read-only local baseline, start the built API and run:

```powershell
node scripts/read-load.mjs
```

Use `LOAD_BASE_URL`, `LOAD_PATH`, `LOAD_CONCURRENCY`, and `LOAD_DURATION_SECONDS` to select an approved read endpoint and bounded load. `LOAD_SESSION_COOKIE` or `LOAD_INTERNAL_BEARER` enables authenticated probes. The tool prints request count, status distribution and p50/p95/p99 latency; it fails on network errors or 5xx. Establish a target from the deployment's capacity before considering a run a pass. Do not send this load to a shared deployment without a planned window.

A local three-second `/ready` probe at concurrency 5 returned 68/68 HTTP 200
on 2026-11-02, with p95 761 ms. This is a functional baseline, not a capacity
or production load certification.

## Backup and restore

On an isolated target, capture a provider snapshot or `pg_dump` of the development database after sanitizing sensitive data. Restore it into another empty project with compatible Supabase roles/extensions. Verify migration checksums, row counts for `app.orders`, `app.order_items`, `app.trip_assignments`, `app.outbox_events`, and `better_auth` users, then run `/ready`, an email login, and a read/write smoke journey. Record snapshot ID, start/end time, restore duration, checksums, and who verified it. This cannot be rehearsed against the single configured development database without risking its data.

## Three-client and physical-device checks

Run one email OTP journey across all three clients using the same fresh preview API: buyer/seller create a multi-item offer and order, buyer accepts a quote revision, fleet assigns a compatible vehicle, and the driver queues an offline location batch plus acknowledged trip commands, reconnects, and submits item-level load evidence. Check duplicate replay, exception/reassignment, delivery confirmation, CORS, cookie persistence, background/offline behavior, and Android/iOS permission prompts on real devices. Record device/OS versions, release revisions, and request IDs. These are release gates, not completed tests.

The official OGD mapped reference now works locally for one reviewed
Wheat/Madhya Pradesh mapping. Hosted activation and Vendor QA remain pending;
other provider/device gates are in [project status](../status.md). Never label
a fixture, stale observation or unconfigured hosted route as live provider data.

## Inputs for live providers

| Integration           | Needed before an adapter can be verified                                                                                                                                                                                                                                                                                     |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Routing and geocoding | Chosen provider or self-hosted service URL, API key if required, permitted production usage, coordinate format, and a known route for distance comparison. The pilot uses versioned provider road snapshots and server budget guards; recheck the selected provider, quota, route provenance and matching deployed revision. |
| Market benchmark data | Official variety-wise OGD source and server-only local key work for one reviewed Wheat/Madhya Pradesh mapping. Confirm provider quota, hosted key/resource settings, additional mappings and Vendor QA before calling the deployed reference feed live. See the [handoff](../api/mandi-reference-handoff.md).                |
| Push notifications    | The actual driver app stack and delivery provider (for example Expo or FCM), server credentials, token lifecycle, opt-in behavior, and a physical device receipt test. In-app notifications are working independently.                                                                                                       |
| Truck telematics      | Hardware or aggregator vendor, truck/device identity mapping, webhook or polling specification, signature keys, sample events, and permitted retention. Driver phone location is a separate operational signal.                                                                                                              |

Strict-mode intake and independent platform manual review are implemented alongside labelled simulation paths. Manual inspection does not verify government provenance; see the [manual-review handoff](../api/manual-document-review-handoff.md). No authorized automatic issuer integration is claimed.
