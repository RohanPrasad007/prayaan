# Component model

## Deployable units

| Component       | Responsibility              | Owns                                                                     | Must not own                                                      |
| --------------- | --------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Vendor web      | Buyer/seller experience     | Forms, view models, browser session use, query cache                     | Pricing authority, stock mutation logic, tenant authorization     |
| Fleet owner web | Fleet operations experience | Fleet views, typed service/repository boundary, portal navigation        | Resource reservation truth, compliance authority                  |
| Driver app      | Native trip execution       | Device permissions, local sync UI, local session/persistence, trip UX    | Assignment authority, final event ordering, official verification |
| API             | Public application boundary | Validation, authz, domain orchestration, contracts, signed media intents | UI state, provider-owned business decisions                       |
| Worker          | Asynchronous execution      | Outbox delivery, expiry, cleanup, provider jobs, heartbeat               | Unbounded loops in serverless request handlers                    |
| PostgreSQL      | Transactional authority     | Constraints, RLS, ledgers, versions, audit state, leases                 | User experience or provider protocols                             |
| Private storage | Evidence/media bytes        | Private objects and signed access                                        | Business authorization or database state                          |

## Client internals

Each client separates four concerns:

1. **Routes/screens** translate navigation and user intent.
2. **Feature components/hooks** implement presentation workflows.
3. **Repositories/services/adapters** translate API contracts into local models.
4. **State/cache/persistence** owns server cache, UI state, and durable/offline state.

Direct HTTP calls scattered through pages are discouraged. Auth/session and
money/status adaptation belong at the boundary so screens cannot invent domain
semantics.

The Driver persists supported intents in `SqliteSyncRepository` and replays them to the real API. Supported payload kinds are `arrival`, `trip_start`, `incident`, `load_event` and `location_ping`; each has its own validation. The queue is device-local and API responses determine confirmation. Receipt codes, uploads and audited corrections remain online. See the [Driver reference](../apps/driver/development-reference.md).

## API internals

```text
server middleware
  -> route validation
    -> auth + membership/driver guard
      -> domain helper/orchestrator
        -> actor-scoped database transaction
          -> outbox/audit/version records
```

- Middleware owns cross-cutting request mechanics.
- Route modules own HTTP parsing and response mapping.
- Domain helpers own pure rules and calculations where practical.
- Database helpers own pools, transactions, actor context, and query boundaries.
- Provider adapters own external protocol translation only.
- Worker stages own bounded asynchronous consumption.

## Dependency direction

- Clients depend on the public API contract, never API implementation modules.
- API routes may depend on domain and infrastructure helpers; domain helpers
  should not depend on Express.
- Database schema authority is SQL migrations, not client types or ORM models.
- Workers share API domain/infrastructure code but are separate runtime entry points.
- Documentation may reference source; source must not require documentation at runtime
  except deterministic contract bundling.

## Shared-code policy

The monorepo does not create a shared runtime package merely because types look
similar. A candidate shared package needs a clear owner, no infrastructure
imports, and real reuse. The API contract remains type-only. `@vt/ui`
contains web-only shadcn primitives and a token bridge for the two Next.js
apps; the Expo driver does not import it. Platform transport and session code
remain local.
