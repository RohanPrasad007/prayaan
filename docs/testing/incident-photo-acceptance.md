# Incident photo acceptance

**Status on 2026-12-06:** The API HTTP/database fixture and native adapter test
exist. Their assertions do not establish a same-build Android device pass.

## API fixture

The [HTTP/database test](../../apps/api/src/incident-evidence-api-db.test.ts)
signs in a synthetic driver, assigns a trip, obtains a signed upload intent,
uploads PNG bytes to a local fake private Storage service, completes media,
links `INCIDENT` evidence, posts an incident, retries it, rejects foreign-trip
evidence, and checks persisted readback. The
[driver adapter test](../../apps/driver/src/services/api/ApiEvidenceRepository.native.test.tsx)
asserts that an incident photo becomes server evidence before an ID is returned.

Run the HTTP fixture only with a disposable **loopback** PostgreSQL/PostGIS
database. It truncates a rate-limit table and writes synthetic records. Follow
the [API database setup](api.md#database-integration), then run:

```sh
npm exec --workspace=@vt/api -- vitest run src/incident-evidence-api-db.test.ts --maxWorkers=1 --no-file-parallelism
```

Record the DB target class (never the URL or password), commit, test count and
result. The test refuses a non-loopback `DATABASE_URL`. Do not point it at
`vt-staging` or any shared database. If local PostGIS is unavailable, record
this gate as unrun rather than using the live project.

## Rohan's Android acceptance

Use an installed development or `vt-test` APK built from the exact commit
being accepted, a connected synthetic approved driver with an assigned trip,
and one small test image. Rohan performs these checks and records app build ID,
commit, Android version, trip test ID, request IDs and redacted screenshots:

1. With network on, attach a photo to an incident. Confirm the UI shows an
   uploaded/server-confirmed evidence ID and the incident is visible after
   closing and reopening the trip. The API readback must link the `INCIDENT`
   evidence to that same trip and driver.
2. Retry after a lost response. Confirm one incident, no duplicate evidence
   association, and no false success message.
3. Force upload failure or expiry. Confirm no server-confirmed photo is shown
   and the incident does not claim an attached photo. Retrying should recover.
4. Go offline before creating an incident. Confirm the queued state is clearly
   distinct from server confirmation. Reconnect, sync, reopen, and confirm one
   server incident with the expected photo behavior. Record whether photo
   upload itself is supported offline; do not infer it from queued metadata.
5. Check another trip/account cannot read or attach this evidence. Remove any
   synthetic records according to the test-environment cleanup procedure.

The [Android test guide](android-e2e.md) covers build setup. Lakshay owns API
fixture failures and backend evidence linkage; Rohan owns device execution
and reports the observed result. A unit pass, synthetic API pass, and device
pass are separate gates.
