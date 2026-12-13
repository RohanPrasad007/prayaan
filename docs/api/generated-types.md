# Generated TypeScript API contract

`packages/api-contract` is the type-only boundary between the API and its four
clients. It generates TypeScript declarations from the checked-in OpenAPI 3.1
document without sharing Express, database, authentication, HTTP, browser, or
native runtime code.

## Authority and generation

The API handler remains the behavioral owner. The checked-in flow is:

1. `scripts/generate-openapi.mjs` produces `docs/api/openapi.yaml` from
   route inventory plus reviewed request and response schemas.
2. `scripts/check-openapi-contract.mjs` checks important endpoint
   invariants against that document.
3. `openapi-typescript` produces
   `packages/api-contract/src/generated.ts` deterministically.
4. `packages/api-contract/src/index.ts` exports only endpoint slices that have
   been checked against their handler and consuming adapter.

Run these commands from the repository root:

```sh
npm run openapi
npm run contract:generate
npm run openapi:check
```

`openapi:check` includes generated-type freshness and fails if the OpenAPI file,
generated declarations, invariant checks, or exported client types drift. Run
it locally for contract PRs while GitHub Actions is disabled.

## Verified slices

| Slice                        | Handler                                             | Consumer                                                         | Exported boundary                                                                                                   |
| ---------------------------- | --------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Fleet vehicles               | `apps/api/src/routes/fleet.ts`                      | `apps/fleet-owner/src/api/repositories/apiVehicle.repository.ts` | list query/record, create, update, availability, and simulated-verification types                                   |
| Fleet vehicle references     | `apps/api/src/routes/references.ts`                 | `apps/fleet-owner/src/api/repositories/apiVehicle.repository.ts` | active vehicle category and model records                                                                           |
| Vendor catalogue reads       | `apps/api/src/routes/catalogue.ts`, `references.ts` | `apps/vendor-web/src/services/api/catalogue-api.service.ts`      | public lot list query/record plus commodity and unit reference records                                              |
| Vendor owned listings        | `apps/api/src/routes/catalogue.ts`                  | `apps/vendor-web/src/services/api/listing-api.service.ts`        | seller-scoped lot list query/record and authenticated lot detail response                                           |
| Driver notifications         | `apps/api/src/routes/commercial.ts`                 | `apps/driver/src/services/api/ApiNotificationRepository.ts`      | authenticated inbox records and single/read-all acknowledgement responses; connected read state persists on the API |
| Vendor notifications         | `apps/api/src/routes/commercial.ts`                 | `apps/vendor-web/src/services/api/notification-api.service.ts`   | inbox records, single-read and read-all acknowledgement responses                                                   |
| Private offer Realtime grant | `apps/api/src/routes/realtime.ts`                   | `apps/vendor-web/src/features/negotiations/offer-realtime.ts`    | short-lived token, project URL and key, private topic, and `changed` event response                                 |

The generated file contains the complete OpenAPI inventory, but its presence is
not a claim that every endpoint has completed consumer-level verification. New
public aliases are added to `src/index.ts` only with handler checks and a client
adapter or contract test.

## Versioning rule

A breaking API shape change must either update the API contract and every
affected consuming adapter in the same pull request or use a backwards-
compatible transition period. Client-specific session handling, cookies,
tokens, retries, idempotency, offline queues, and transport code remain owned by
their application.

The package is private and versioned with the repository. Apps depend on the
workspace version so a clean root install always links the matching contract.
