# API testing

## Deterministic verification

```sh
npm run typecheck --workspace=@vt/api
npm run test:api:unit
npm run openapi:check
npm run build:api
```

The unit project automatically discovers `src/**/*.test.ts`, excluding classified
integrations. It uses synthetic SMTP/auth settings and non-serving loopback SQL
addresses. Its fetch guard rejects unmocked external HTTP; deterministic provider
mocks can replace fetch. Tests cover domain logic, adapters and route contracts.
New SQL suites must use `*-db.test.ts`; older integration names remain explicitly
classified in `apps/api/vitest.config.ts`. Do not add a growing unit-file allowlist.
GitHub workflows remain disabled while the account budget is exhausted.

Vitest projects enforce four boundaries:

- `unit`: deterministic tests, automatic discovery and no shared SQL/provider access.
- `integration`: mutating fixtures require loopback owner/runtime URLs and a test
  database name before module setup. It excludes the existing-staff smoke. Private objects use a per-file in-memory
  adapter with actual bytes, MIME, bucket/path-bound expiring grants and cleanup.
  Image normalization and application SQL/RLS remain real. This proves application
  behavior, not Supabase service policy or delivery. Unmocked redirects are rejected.
- `live-storage`: explicit opt-in copies of the four private object HTTP suites.
  Run `npm run test:live-storage --workspace=@vt/api` only with loopback test SQL,
  an authorized private test Storage service and its service key. Requires HTTPS;
  real fetch permits only loopback and that exact provider origin, with redirects
  rejected. These checks upload/remove controlled objects and are not implicit.
- `connected-smoke`: explicitly selected rollback-only existing-approved-staff
  smoke. Both SQL URLs and project reference must match canonical VT. It never
  provisions arbitrary staff. Run only when authorized canonical access is available:
  `npm run test:connected-smoke --workspace=@vt/api`.

`npm test --workspace=@vt/api` selects unit and integration projects only. Root
`npm run test:api:unit` selects units only. Connected smoke is never implicit.
See [current evidence](../operations/review-remediation-2026-12-13.md).

## Admin privileged fixtures

Any test that provisions roster identities now requires an isolated loopback
`*_test` database. The fixture helper uses only the four approved email/role
pairs; it cannot leave arbitrary active staff behind. Never run those suites on
the shared target. `platform-workspace-db.test.ts` is different: it uses existing
approved actor IDs at a test HTTP boundary and the real restricted role, then
rolls back every audit/write. It is a canonical existing-staff smoke and skips
loopback databases, where isolated privileged fixtures cover staff setup instead.
It does not verify Better Auth cookie login. See
[the remediation evidence](../operations/admin-remediation-2026-12-11.md).

## Database integration

The14December complete isolated project passes196 tests across99 passing files,
with one file/two tests intentionally skipped for the existing browser harness.
All40 legacy guarantees are mapped; the shared SMS/simulated-approval setup is
retired. See [the inventory and verification](api-race-migration.md). This does
not establish live Storage,worker,bank,provider or native-device acceptance.

Run DB tests only against an isolated PostgreSQL/PostGIS database. The
checked-in but disabled CI workflow documents the reference setup:

1. Start a disposable PostgreSQL 17/PostGIS service.
2. Set owner and restricted test connection URLs.
3. Run `node scripts/bootstrap-ci-database.mjs`.
4. Run `npm run migrate -- apply`.
5. Run `npm run --workspace=@vt/api set-runtime-password`.
6. Run `npm run test:api:db`.
   The incident-photo HTTP/database suites require a disposable loopback
   database; run `npm run test:api:db:loopback` only against that target.

The database suite covers outbox behavior, RLS and actor isolation, email auth,
market mapping and refresh, push-worker persistence and incident-photo links.
The full API integration project selects current concurrency and private-image
lifecycle suites. Storage is controlled by default; `live-storage` is separate
provider acceptance. All40 original shared race guarantees now have mapped
current HTTP/SQL replacements,so the obsolete phone-OTP/simulated-approval
shared setup and its discovery entry are retired. The
[migration inventory](api-race-migration.md) preserves every original guarantee
and the [follow-up](../operations/project-review-followup-2026-12-13.md) records
current verification separately from earlier failing runs. Current order/offer
checks retain actual overlapping requests,restricted SQL,single-effect and
reservation-deadlock assertions.
The current reviewed-Driver fixture runs activation, private document upload,
submission, independent manual review and explicit final approval through real
HTTP sessions. It verifies incomplete-review refusal, replay and owned cleanup
after a failing callback. Its controlled bytes/SMTP/Storage do not establish
official identity verification. The separate current vehicle fixture covers
private upload/review, explicit final approval and pending-replacement invalidation.
Current assignment and trip guarantees have mapped HTTP/SQL replacements;
provider,hosted and physical-device acceptance remain separate.
The current GPS suite uses a clearly seeded downstream trip/acknowledged
assignment after the current approval flows. It verifies GPS replay/conflicts,
Driver/Fleet visibility, Vendor denial, capture-time retention and delivery
cutoff; it is not dispatch, acknowledgement or real-delivery acceptance.
Serial execution protects shared fixture rate
limits. Never supply the shared release database to mutating integration suites.
The 4 December service-backed run (145 tests, one intentional skip) is historical
provider evidence, not a result of the current credential-free unit command.

## Contract verification

`npm run openapi` regenerates `docs/api/openapi.yaml` from route inventory and
the maintained endpoint reference. `npm run openapi:check` fails if the file is
stale or violates integration invariants. Route or payload changes must update
the reference, generator metadata, tests, and affected client guidance together.

## Smoke and release checks

- `/health`, `/ready`, `/openapi.json`, and `/reference`
- Email OTP send, verify, session persistence, and `/api/v1/me`
- One authorized read and mutation for vendor, fleet, and driver
- Signed private-media upload, completion, read, and cleanup
- One bounded worker tick and resulting heartbeat/outbox effect
- CORS preflight for fresh browser origins and native cookie persistence
- Idempotent retry and expected `401`, `403`, `409`, and `429` handling

Simulation flags must be visible in clients, and tests must not imply real
payments, official KYC/vehicle verification, truck-safe routing, or official
e-way documents.

Historical verification evidence is in the
[2026-11-11 testing handoff](../archive/audits/api-testing-handoff-2026-11-11.md).

The current order financial-readback fixtures use the existing explicit payment
simulation contract solely to verify access projections, version/price consent
and cancellation/refund compatibility. Simulated payment/refund records are not
real NEFT/RTGS settlement or refund evidence. See the
[race migration inventory](api-race-migration.md) for the precise replaced cases.
