# Command reference

Run commands from the repository root unless noted.

## Development

| Command              | Result                                           |
| -------------------- | ------------------------------------------------ |
| `npm ci`             | Reproduce root workspace install                 |
| `npm run dev:api`    | API watch server                                 |
| `npm run worker`     | API background worker                            |
| `npm run dev:vendor` | Vendor Next development server                   |
| `npm run dev:fleet`  | Fleet Next development server                    |
| `npm run dev:admin`  | Internal Admin Next server (port 3003)           |
| `npm run dev:driver` | Start Metro and open the Android development APK |

## Verification

| Command                        | Result                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------ |
| `npm run docs:check`           | Documentation placement and case-sensitive local links                               |
| `npm run typecheck`            | All workspace typechecks                                                             |
| `npm test`                     | Deterministic API, driver, fleet, vendor, shared UI, and database-target guard tests |
| `npm run deps:check`           | Verify centrally managed dependency versions                                         |
| `npm run env:check`            | Verify environment templates and required names                                      |
| `npm run test:e2e:web`         | Local-mode fleet Playwright journey, axe, and visual check                           |
| `npm run test:e2e:android`     | Maestro sign-in check on an installed Android development build                      |
| `npm run test:api:unit`        | Credential-free API unit selection                                                   |
| `npm run test:api:db`          | Isolated database integration selection                                              |
| `npm run test:api:db:loopback` | Incident-photo database suites; requires disposable loopback PostgreSQL              |
| `npm run lint`                 | Available workspace linters                                                          |
| `npm run openapi:check`        | Contract freshness and invariant check                                               |
| `npm run contract:generate`    | Regenerate TypeScript types from checked-in OpenAPI                                  |
| `npm run contract:check`       | Fail when generated TypeScript types are stale                                       |
| `npm run build`                | All buildable workspaces                                                             |

## Database and operations

| Command                     | Safety/use                                                                    |
| --------------------------- | ----------------------------------------------------------------------------- |
| `npm run migrate -- status` | Inspect migration ledger                                                      |
| `npm run migrate -- apply`  | Apply ordered migrations to explicitly selected DB                            |
| `npm run migrate:replay`    | Replay only to fresh `REPLAY_DATABASE_URL`                                    |
| `npm run seed:catalogue`    | Reconcile taxonomy with default rollback; needs DB access and private backups |
| `npm run status:operator`   | Inspect operator-facing backend status                                        |
| `npm run load:read`         | Bounded approved read-load probe                                              |
| `npm run db:target:check`   | Verify expected Supabase project ref before remote database work              |

Workspace-specific commands can be invoked with
`npm run <script> --workspace=@vt/<workspace>`.

When running Vendor and Fleet together, use
`npm run dev --workspace=@vt/fleet-owner -- --port 3001`; `dev:fleet` otherwise
uses Next's default port 3000. `dev:driver` opens a matching installed Android
development build. For local Android API access repeat
`adb reverse tcp:4000 tcp:4000` after reconnecting. The
[full guide](../testing/pooling-account-to-delivery.md) separates deterministic,
guarded fixture, inbox, hosted and device acceptance.
