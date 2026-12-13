# API and worker overview

[Party-supplied e-way packet files](../architecture/party-eway-packet-files.md) now open/download as validated PDF, PNG or JPEG in Fleet and Driver, with exact packet identities, expiry and scoped offline handling. [Verification and independent QA](../testing/party-eway-packet-files-2026-12-13.md) distinguish local fixtures from hosted/native acceptance. No migration or environment changes.

[Fleet split and consignment progress](../architecture/fleet-split-progress.md) now joins planned/actual stop order, measured cargo by load/leg, proof, receipts, readiness delays and exceptions in Assignment Details. [Local verification and independent QA](../testing/fleet-split-progress-2026-12-13.md) preserve scope/version and hosted/native evidence boundaries. Migration198 adds a narrow owner-only stop-proof lookup; no environment changes.

[Fleet remaining-stop replanning](../architecture/pooled-route-replanning.md) now supports explicit outstanding-stop order, exact versioned preview/claim, completed/current-stop protection and renewed Fleet review. Passenger-car routing limitations are explicit. [Local verification and independent QA](../testing/pooled-route-replanning-2026-12-13.md) remain separate from hosted/native acceptance. No migration or environment changes.

The API is an Express 5 and TypeScript application in the `@vt/api`
workspace. It serves Vendor, Fleet, Driver and internal Admin clients, owns application
authorization, and coordinates PostgreSQL, private storage, notifications,
realtime authorization, external reference providers, and background work.

## Documentation map

- [Endpoint and permission reference](endpoint-reference.md)
- [Generated OpenAPI 3.1 contract](openapi.yaml)
- [Generated TypeScript contract](generated-types.md)
- [Frontend integration contract](frontend-integration.md)
- [Frontend model adapters](model-adapters.md)
- [Verified ratings client handoff](verified-ratings-handoff.md)
- [Mapped mandi reference client handoff](mandi-reference-handoff.md)
- [Historical integration roadmap](integrations/roadmap.md)
- [Integration setup](integrations/implementation.md)
- [API testing](../testing/api.md)
- [Database and persistence](../database/README.md)

## Runtime components

- `src/server.ts` creates the HTTP application and exposes health, readiness,
  OpenAPI, Better Auth, and versioned business routes.
- `src/routes/` contains commerce, fleet, execution, media, reference, realtime,
  invoice, incident, and notification handlers.
- `src/db.ts` owns database pools and actor-scoped transactions.
- `src/auth.ts` configures Better Auth and trusted origins.
- `src/worker.ts` processes bounded outbox, expiry, retention, refresh, and
  integration work.
- `src/migrate.ts` applies or verifies ordered SQL migrations and checksums.

## Implemented domains

The API covers email OTP sessions, profiles, businesses and capabilities,
catalogue and listings, carts and orders, RFQs and bids, versioned offers,
inventory ledgers, consignments and freight, fleet vehicles and drivers,
transport requests and assignments, pooling, driver activation and duty,
trip execution and location, evidence and documents, incidents, notifications,
subscriptions, private media, reference data, integration jobs, and audit state.

Driver/Vehicle approval belongs exclusively to independent Admins; legacy simulation flags grant no approval authority. Separate flags still gate simulated e-way paths; payment/subscription endpoints explicitly return demo records. The pilot freight price is a separate accepted server snapshot using configured tariffs and provider roads. Direct-bank records and independent manual review are implemented alongside simulation; neither establishes independently verified settlement or government authenticity.

## Local commands

Run commands from the repository root:

```sh
npm run dev:api
npm run worker
npm run typecheck --workspace=@vt/api
npm run test:api:unit
npm run openapi:check
npm run contract:generate
npm run build:api
```

For database-backed work, configure `apps/api/.env`, apply migrations
only to an isolated or explicitly selected database, provision the restricted
runtime role, and follow the [testing guide](../testing/README.md).

## Response and mutation rules

Successful application routes use `{ "data": ... }`; errors use
`{ "error": { "code": "...", "message": "..." } }`. Money is represented in
integer paise or decimal strings for `bigint` values. Retriable mutations use an
`Idempotency-Key`, and server-generated IDs, totals, versions, and statuses are
authoritative after every write.

## Deployment state

The fresh `vt-api` Vercel project is the one connected API target for VT. Its
staging-branch `/health` and database-backed `/ready` endpoints returned HTTP
200 on 2 December 2026. This proves process and database reachability, not
every authenticated client workflow. The deployed revision and remaining gates
are recorded in [project status](../status.md) and the
[hosting plan](../operations/HOSTING_PLAN.md). Do not use legacy VT API
URLs as a substitute for this target.

## Current pilot contracts

Start with [pooled freight](../domain/pooled-freight.md) for pricing and execution.
`platform-tariff.ts`, `routes/active-pooling.ts`, `pool-stop-execution.ts`,
`routes/execution.ts` and `delivery-receipt-readiness.ts` connect the published
price, same-assignment claim, stop state, audited correction and receipt gates.
Legacy carrier quotes are separate. The maintained endpoint reference and its
generated contract already describe these routes; do not create a competing
specification from older app handoffs.
