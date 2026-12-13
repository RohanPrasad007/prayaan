# Transport-request freight verification — 11 December 2026

Implementation: [API freight projection card](https://trello.com/c/xxVrkNau).
The [read contract](../architecture/transport-request-freight.md) describes
accepted/indicative/stale/unavailable prices and the retained pilot boundary.

## Verification

Observed local results: **334 API unit tests /60 files**, including eight new
projection cases; focused projection/dispatch HTTP tests **12/2**; expanded
installed-schema booking HTTP/RLS fixture **1/1**, with all synthetic state
rolled back. API typecheck/build and Fleet typecheck passed. The root API unit
command now includes the new projection regression. All seven workspace
typechecks and the Fleet mapper's five compatibility tests passed. OpenAPI /
generated-contract checks passed (320 operations,144 typed requests,308 typed
responses), and the documentation check passed for244 Markdown files. Commit
secret/diff checks are recorded with the implementation PR.

The projection regression covers exact int8 paise, missing/malformed records,
unaccepted references, carrier commitments, and platform invalidation after
weight, volume, packing, routing or booked-gate changes. It is included in the
root API unit command, alongside existing route regressions.

The expanded `listing-packing-http-db.test.ts` runs HTTP routes over real
Postgres with the restricted runtime role/actor and installed migrations. Its
transaction creates isolated synthetic actors/businesses/lots, linked packing,
standard/negotiated/RFQ bookings and accepted prices. It checks:

- Booking derives declared planning cargo before final readiness; Buyer accepts
  the exact price and simulated advance releases one open request. No real money.
- Fleet list/detail agree on accepted amount, planning provenance and versions;
  private no-store headers and outsider 404/selected-business denial hold.
- Accepted platform price outranks a newer unaccepted carrier quote. Once the
  accepted price is superseded in a rollback-only fixture, the targeted request
  exposes the active quote as indicative with exact `9007199254740993` paise in
  list/detail/nested JSON, ignoring a newer expired reference. Expiring that quote
  yields unavailable/null; no invented rate appears.
- A changed packing plan removes the old pool listing and rejects the retained
  Fleet detail URL. The Buyer sees stale/null; explicit repricing/reapproval
  restores pool availability without another initial advance.

Provider geometry is stubbed in that fixture; database constraints/RLS/route
handlers/booking logic are real. All rows and temporary role settings roll back;
the installed-migrations mode applies no DDL or migration ledger changes. The
extra financial selection rows are synthetic, under a nested savepoint, and
restored before the rest of the booking journey. An initial fixture violated
the one-current-carrier-quote constraint; the expired comparison record was
corrected to a separate demo reference instead of weakening that constraint.

```powershell
node scripts/check-db-target.mjs
$env:VT_TEST_INSTALLED_MIGRATIONS='1'
npm exec --workspace=@vt/api -- vitest run src/listing-packing-http-db.test.ts --maxWorkers=1 --no-file-parallelism --testTimeout=90000
Remove-Item Env:VT_TEST_INSTALLED_MIGRATIONS
npm run test:api:unit
npm run typecheck --workspace=@vt/api
npm run build --workspace=@vt/api
npm run typecheck --workspace=@vt/fleet-owner
npm run openapi:check
npm run docs:check
```

Use only `vt-staging` / `tester` / `akshaytester5280@gmail.com`, project
`aqziacloliklfqxvtzjj`, installed tracked schema through171. No new migration,
dependency or environment variable is introduced. Generated OpenAPI/types include
the read-only fields; no existing write contract or financial balance changed.

## Independent QA

The later [Fleet client follow-up](fleet-freight-display-2026-12-11.md) addresses
the request mapper/detail exact-paise/status gap below. Earlier numeric-format
limitations describe the API-only checkpoint; other financial UI remains
separately scoped.

Rohan's separate Review card should record matching API/Fleet revisions and
actual local/hosted sign-in, request IDs, roles, declared planning provenance,
accepted and stale readbacks, repricing/reapproval and denial results. Check that
the Fleet client does not treat indicative data or a tariff demo calculation as
carrier acceptance or settlement. Existing client numeric formatting can round
unsafe int8 values; use exact API strings as evidence and keep UI improvements
on their own card. Do not invent cargo density or bypass final packing/loading
because planning weight/volume exists.

Hosted verification remains deferred to13December. Controlled test actors and
stubbed geometry do not establish physical fit, live provider availability,
real sign-in, truck-safe routing or native/hosted end-to-end acceptance.
