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
The full API integration project also selects race and private-image lifecycle
suites. Storage is controlled by default; `live-storage` is separate provider
acceptance. The legacy `race.test.ts` still assumes simulated KYC, old carrier
quotes and incomplete addresses, and currently fails setup. It remains selected
and visible; do not treat the complete integration gate as passing. Its current
repair status and other fixture corrections are in the
[13 December follow-up](../operations/project-review-followup-2026-12-13.md). Serial execution protects shared fixture rate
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
