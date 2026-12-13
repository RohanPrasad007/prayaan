# Driver API integration

The [road navigation guide](road-navigation.md) documents geometry projection,
current-stop refresh, online launch guards and the Android acceptance boundary.

The driver app selects repositories in
`apps/driver/src/repositories/index.ts`. The auth, driver, trip, shipment,
evidence, incident, notification, and support-request interfaces use adapters in
`apps/driver/src/services/api/`. The API origin is
`EXPO_PUBLIC_VT_API_BASE_URL`. The native app must reach the public
transport endpoint of `vt-api` without a bundled Vercel bypass secret.

**Scoped-session implementation (11 December):** OTP, sign-in, session reads
and logout use `/api/auth/driver`; every HTTP/PDF request forces `X-VT-App: driver`.
Native requests carry the returned bearer and/or the Driver-only cookie,
never a fabricated legacy cookie. SecureStore key names remain compatible with
installed builds; an old legacy session must sign in again because the API
checks its recorded app scope. See the [identity and cleanup contract](../../architecture/app-identity-context.md)
and [controlled verification and Rohan acceptance matrix](../../testing/driver-identity-2026-12-11.md).
Vendor/Fleet client migration and simultaneous installed/browser acceptance are
separate remaining work; hosted checks remain deferred to 13 December.

## Contract and session

Session/profile validation failures retire the verified Driver and active local
partition; retryable failures retain credentials for restoration. Queue access
requires both the persisted owner and in-memory verified identity, while durable
rows retain their original owner and key. Failed restoration clears temporary
KYC assets, and a KYC identity-refresh failure cannot promote the route to
approved. See [enrollment boundary verification](../../testing/driver-enrollment-boundaries-2026-12-12.md).

The [OpenAPI contract](../../api/openapi.yaml),
[endpoint reference](../../api/endpoint-reference.md), and API route code
are authoritative. `apiClient.ts` handles network requests and the native
session cookie path. `ApiAuthRepository.ts` performs driver activation and
email OTP sign-in. The API checks the driver binding and assignment before
returning private trip data or accepting a command. Client-side UI gating is
additional feedback, not an authorization boundary.

Connected trip, shipment, evidence, incident, and notification adapters
preserve the backend's IDs, statuses, and error results. Uploads must complete
with server evidence IDs before the app reports server-confirmed delivery
progress. The native client must not relabel a failed upload as a successful
local draft.

Driver verification uses private uploads, server `READY` confirmation and real asset IDs before submission. Failed requests remain pending. After submission, the UI shows **Pending Admin Verification**. An independent Admin reviews the required documents and explicitly approves the Driver entity; `SUBMITTED` and legacy `DEMO` never unlock access. Timed/skip approval and its network request are removed even if an old build contains `EXPO_PUBLIC_DEMO_KYC=true`. See [Admin entity verification](../../architecture/admin-entity-verification.md).

## Arrival, handover and loading

The [pickup-readiness contract](../../api/driver-pickup-readiness.md) separates
physical arrival from seller handover. Arrival can be recorded while freight or
packaging is pending; the durable outbox displays pending until the API confirms
the event. A consignment QR identifies cargo and never substitutes for the seller
code. Packaging badges use the selected consignment's readiness; a failed read
is unknown, not ready.

After handover, inspection completion rechecks explicit server `canLoad` before
opening loading. Ordinary whole-trip starts check their attached cargo. The implemented pooled path handles the later consignment on its own stop, seller code and load without starting a second trip. Loading and departure writes can still reject a stale readiness
snapshot. API PR #358 supplies the aligned freight lock and loading projection;
connected fixtures require its migration `20261207013100`.

Measured loading is submitted separately from departure. Initial departure
requires the current initial cargo's server-confirmed load; it does not require
collecting a future on-route consignment before the trip can start. A later
pooled pickup verifies its own seller code and load, then completes that stop
without restarting the trip. Pending
offline records cannot satisfy this check. Readiness and quantities are read
again before departure, and the actual start write must succeed before showing
IN TRANSIT. The current API permits departure with a recorded variance because
Fleet resolution requires an IN_PROGRESS trip. The client requires an explicit
choice to request departure with review pending; it never labels that variance
approved or changes payment. A recorded load restored after restart offers the
departure action without uploading another slip or overwriting a measurement.
The two-order pilot uses separate whole-consignment unloading at each drop;
within-consignment split/partial deliveries are outside that pilot.

## Other local boundaries

The e-way bill screen cannot issue, verify, or download an official document;
its former sample PDF, fake barcode, fallback tax IDs, and fabricated offline
file path have been removed. Help requests now require a connection and are
shown as received only after `POST /driver/support-requests` or an authorized
readback confirms storage. A stable UUID survives a lost response and is reused
on retry; there is no automatic offline Help queue. The sync
queue is a device-local SQLite outbox that replays supported trip mutations to
the API; a queued item is not server-confirmed until replay succeeds.

Quantity retries distinguish definite rejection from unknown outcome: a deliberate retry after a known server-rejection conflict gets a fresh key and a new operation, retaining the rejected audit row. SQLite must permit that new attempt as well as clearing the repository key cache. Network/lost-response retries retain the original key; identity/acknowledgement conflicts and edited uncertain measurements remain protected. This is not automatic conflict replay or variance approval. See [the outbox contract](../../technical/carrier-quotes-and-driver-sync.md) and [11 December evidence](../../testing/driver-quantity-conflict-retry-2026-12-11.md).

The SOS screen sends an API-backed fleet alert, but it does not contact emergency
services. Incident photos must upload as `INCIDENT` evidence before a report
can claim them. The report sends up to five evidence IDs, and the API links
them atomically after checking the reporting driver and trip. Text-only
reports can wait in the SQLite sync queue; failed photo uploads do not become
text-only successes. Upload completion and evidence creation are safe to retry
with the same media asset after an interrupted response. A changed evidence
kind or metadata remains a conflict. A photo-backed report can be queued
after upload if its incident request is interrupted. Active and historical trip
screens (`/(app)/trip/active` and `/(app)/history/[id]`) render connected
incident history from `GET /api/v1/trips/:tripId/incidents` with loading,
empty, error/retry, and detail navigation states. The incident detail API
returns linked IDs; the native gallery currently displays photos stored on
that device, so remote photo viewing on a second device remains separate work.
The [device testing record](../../operations/driver-device-testing.md) explains
which trip and evidence actions were exercised on Android and which were
completed later by an API smoke script.

## Verify a change

```sh
npm run typecheck --workspace=@vt/driver
npm run test --workspace=@vt/driver
npm run test:e2e:android
```

Run the Android command only with a matching installed development build,
Metro, Maestro, and a connected emulator. Use the
[Android E2E guide](../../testing/android-e2e.md). The checked-in Maestro
flow currently covers the sign-in screen and invalid email only; a complete
connected trip, evidence, delivery, and offline journey is still open. See
[project status](../../status.md).

## Receipt, correction and restored-session contract

[Current pooled freight](../../domain/pooled-freight.md) is the cross-client
sequence. `PoolExecution` includes per-cargo `receiptReady` and
`receiptVerifiedAt`. A pending consignment can already have a verified handover;
status alone must not reopen its OTP form. The app also preserves a successful
verification if the subsequent route refresh fails.

Receipt code issuance and verification recheck complete item records, recorded/resolved
UNLOAD measurements and READY cargo/signed proof. A retained pickup review remains
visible but does not itself block exact actual-loaded receipt after migration 170;
new transit discrepancies still block handover. `DELIVERY_EVIDENCE_NOT_READY` is not
permission to skip uploads. Driver online corrections submit the saved UNLOAD
ID, expected revision and reason; they preserve the original snapshot, reuse
existing evidence and recalculate review. They are available only before that
current delivery's handover preparation. See migrations 157–159 and the
[measurement handoff](../../api/driver-load-manifest-handoff.md).

The app-group session gate and generation-checked store prevent an empty profile
after reload from appearing as pending KYC. A transient profile/network error is
retryable, while `KYC_CLOSED` refreshes server status rather than prompting an
already approved Driver to upload again. This is client restoration, not a
relaxation of server KYC rules or independent app sessions.
