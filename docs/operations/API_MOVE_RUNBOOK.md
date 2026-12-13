# API move runbook

The API runtime moved from `backend/apps/api` to `apps/api`. Database migrations
now live in `infra/database/`, reference data in `data/reference/`, and
repository tools in root `scripts/`. API-specific demo tools live in
`apps/api/scripts/`. Maintained documentation remains centralized under `docs/`.

## Local contract

- Install once from the repository root with Node 26 and npm 11: `npm ci`.
- Copy `apps/api/.env.example` to the ignored `apps/api/.env` when setting up a
  new machine. Existing local values were preserved during the move.
- Run the API with `npm run dev:api` and the worker with `npm run worker`.
- Apply migrations with `npm run migrate -- apply`; the runtime resolves them
  from `infra/database/migrations`.
- Generate and validate the API inventory with `npm run openapi` and
  `npm run openapi:check`. The checked-in output remains at
  `docs/api/openapi.yaml` and is bundled into the API build.

## Current hosting contract

The `vt-api` Vercel project exists with `apps/api` as its application root.
The repository-level install is authoritative, so the deployment must install
from the repository root and run `npm run build:api`. Use Node 26. Do not reuse
any legacy project, hostname, or environment defaults.

Copy only the variable names documented in `apps/api/.env.example` into the
provider. Secrets stay in the provider. Set `BETTER_AUTH_URL` and
`WORKER_PUBLIC_URL` to the new HTTPS API origin, and configure the fresh fleet
and vendor origins through `WEB_ORIGIN` and `WEB_ORIGINS`.

Apply database migrations from a trusted operator environment before promoting
the deployment; never run them as part of the hosting build. Verify `/health`,
`/ready`, `/openapi.json`, one authenticated read/write journey, and one bounded
worker tick before opening the single VT release target to users.

## Rollback

Retain the previous successful `vt-api` deployment and restore it if a new
release fails. Do not point the repository back to a legacy deployment. See
the [hosting record](HOSTING_PLAN.md) and [status](../status.md) for current
project and gate details.
