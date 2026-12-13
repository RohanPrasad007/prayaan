# Transaction business authorization — 13 December 2026

Scope: [implementation card](https://trello.com/c/jA6H17LF) and
[architecture/calling convention](../architecture/transaction-business-authorization.md).
This fixes nested runtime checkouts, independently of the shared worker heartbeat
or hosting release gates.

## Focused verification

`routes/business-authorization.test.ts` has seven unit cases covering default
runtime queries, exclusive supplied-client use, all app-scope parameters, exact
403 behavior and propagation of transaction errors without a pool fallback.
It is included by the existing API unit command's routes discovery.

`business-authorization-db.test.ts` refuses any owner/runtime connection outside
an isolated loopback *_test database before setup. It uses the actual db.ts pool,
actor context, transaction wrapper and installed PostgreSQL/RLS. Test-only limits
are four connections and a one-second acquisition timeout, restored in teardown.
Application limits and configuration are unchanged.

Eight database cases cover:

- Four concurrent controlled HTTP writes acquire four distinct PostgreSQL
  backends, synchronize while all four slots are occupied, authorize through
  their transaction clients and commit within a five-second wall-clock budget.
- A permitted business write followed by a denied cross-business check rolls
  back, and the actor setting is absent on a later unscoped checkout.
- Nontransaction calls retain allow/deny behavior. Members remain allowed only
  when owner-only access is not requested.
- Suspended capabilities, revoked memberships, suspended businesses, wrong
  app/business kind and an unrelated account remain denied.

These are real local SQL and HTTP checks with synthetic actors, not a load result
for deployed traffic or real browser sign-in. Fixtures are removed afterward;
the suite does not upload Storage objects, issue OTPs or send provider traffic.

The focused command passes all 15 tests:

```powershell
# Set DATABASE_URL and RUNTIME_DATABASE_URL to the disposable loopback DB first.
$env:NODE_ENV = 'test'
npm exec --workspace=@vt/api -- vitest run src/routes/business-authorization.test.ts src/business-authorization-db.test.ts --maxWorkers=1 --no-file-parallelism
```

The database regression is also included in `npm run test:api:db:loopback`.
Do not use the shared vt-staging database for this test. The only canonical
shared target remains vt-staging / tester / akshaytester5280@gmail.com /
aqziacloliklfqxvtzjj; this task makes no shared database changes.

## Final implementation checks

- API typecheck and build pass.
- The complete configured API unit selection passes 652 tests across 99 files.
- Focused helper/concurrency/authorization verification passes 15 tests.
- `test:api:db:loopback` passes all 10 tests across three files, including the
  new eight-case connection-reuse regression and both existing incident suites.
- Broader route verification: packing profiles, consignment packing, negotiated
  products, direct bank and split-delivery HTTP/RLS suites pass nine tests across
  five files. The additional operational-booking fixture fails before booking
  because its listing payload omits the required packingProfiles array.
  [Separate maintenance card](https://trello.com/c/8fOnP47c) tracks adapting the
  fixture without weakening production validation. This broader command is not
  reported as green; the fixture remains unchanged by this implementation.
- A source-tree inspection confirms all 19 direct transaction authorization calls
  supply their enclosing client; no such direct call remains on the default pool.
- Docs/link checks pass; generated API contracts are unchanged and check cleanly.

The complete provider-dependent integration matrix was not run: several other
tests require live private Storage or external services. The results above are
the full configured unit selection plus the explicitly named local DB suites,
not a claim of complete provider or hosted acceptance.

## Independent QA handoff

After merge, Rohan's linked Review card should identify the merged revision,
API/client versions and environment. Verify concurrent permitted packing/booking
changes complete, exact unauthorized requests remain denied, rollback preserves
previous state, and UI errors/retries do not create duplicate writes. Record
steps, expected/actual results and redacted timing/log evidence.

No endpoint, environment or migration change is required. Local verification
does not close independent signed-in or hosted acceptance. No deploy is part of
this task.
