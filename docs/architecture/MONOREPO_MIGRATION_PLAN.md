# Historical monorepo migration plan

This is the execution record for the structural migration, not the current
work queue. Use the [repository structure](repository-structure.md),
[project status](../status.md), and
[tooling implementation plan](../development/tooling-implementation-plan.md)
for current instructions. GitHub Actions workflows were disabled on
4 December 2026 because the account budget is exhausted; older CI steps below
describe the original plan.

Status on 2 December 2026: the structural move into one npm workspace and
centralized docs is merged. The generated API contract, connected adapters,
single VT database, and fresh `vt-*` services exist. Full client journeys,
Android regression, recovery rehearsal, and GitHub Actions checks remain open.
The `staging` Git branch has the same file tree as `main`; it is not a second
database or product environment. See [current project status](../status.md)
for the latest verified gates. The older phase instructions below are the
historical execution plan, not commands to repeat against the live target.

Implementation checkpoint (2026-12-02):

- The VT release target is `vt-staging` (`aqziacloliklfqxvtzjj`) in the
  `tester` organization of `akshaytester5280@gmail.com`. It has 92
  checksum-recorded migrations, including order dispute intake. Local and
  hosted integration commands must verify this project ref before running
  mutations.
- Driver notification reads and acknowledgement actions use verified contract
  types and the API's durable read endpoints. Connected failures are surfaced
  in the alerts screen; the local repository remains for explicit mock mode.
- Remote database migration, runtime-role provisioning, and database tests now
  require an explicit expected Supabase project ref and reject mismatched
  owner, runtime, and API URLs before opening a database connection. The API
  startup guard passed in a fresh PR Preview. Git `staging` now matches `main`;
  Vercel rate-limited the corresponding staging deployments.
- PRs #144–#148 brought fleet reassignment and request rejection forms into
  the current validation pattern, removed hidden fleet checkout/document test
  controls, and restored the vendor root lint gate. Their local fleet/vendor
  suites, affected builds, and docs checks passed. The tooling migration
  continues in the [implementation plan](../development/tooling-implementation-plan.md).

Implementation checkpoint (2026-11-30):

- PRs #25–#29 added verified vendor notification and owned-listing types, fleet
  reference types, and staging database security hardening. The complete
  [verified slice list](../api/generated-types.md) is maintained separately.
- At this checkpoint, `vt-staging` had 91 ordered, checksum-matched migrations. `vt-api`,
  `vt-fleet-owner`, `vt-vendor-web`, and `vt-driver-web` are connected to this
  repository. Fleet and vendor have protected, ready mock-data previews. The
  driver web preview is also ready after adding static clean URL routing. The
  API preview awaits fresh staging credentials. The
  [hosting plan](../operations/HOSTING_PLAN.md) records the preview gate and
  remaining credentials.

Implementation checkpoint (2026-11-29):

- PR #3 established this migration plan, PR #4 recorded the baseline, and PR #5 merged the root npm workspace.
- The root toolchain is Node 26 with npm 11.17.0 and a single root lockfile.
- PR #6 added app-scoped backend, fleet-owner, vendor, and driver workflows plus the root-change aggregate gate.
- PR #7 made every required check context appear on every pull request while using pinned, job-level path detection to skip unaffected expensive checks.
- The backend gate now replays all migrations in an isolated PostgreSQL 17/PostGIS 3.7 service and runs credential-free database integration tests through the restricted runtime role.
- `main` protection requires the six path-aware application/workspace checks plus documentation verification, an up-to-date branch, resolved conversations, and linear history; administrator enforcement is enabled and force pushes and deletion are disabled.
- Phase 3 moved fleet owner in PR #10, vendor web in PR #11, driver in PR #12, and API in PR #14. All four runtimes now live under `apps/`.
- PR #19 moved ordered database migrations to `infra/database/migrations` with unchanged SQL and an isolated replay.
- PR #20 reconciled environment templates with the app code and added template coverage to CI. PR #21 moved the unchanged demo catalogue to `data/reference/`; its seed command remains read-only by default and CI validates the checked-in rows.
- Repository-level OpenAPI, documentation, database, and operator tools now live in root `scripts/`; the demo seed and verifier live beside the API in `apps/api/scripts/`. The legacy cross-repository sync script has been retired.
- Phase 4 starts with `packages/api-contract`, deterministic OpenAPI-to-TypeScript generation, and the fleet vehicle slice. Only audited endpoint aliases are exported to clients; the full generated inventory remains an internal source artifact.
- Hosting will be provisioned fresh under the `vt` namespace rather than migrated from legacy projects.
- Phase 5 now inventories each app's public and server-only environment variables in [the environment matrix](../getting-started/environment.md) and checks template coverage in CI.

## 1. Goal and success criteria

Turn the four colocated projects into one workspace that can be installed, checked, and changed from the repository root while keeping the API, two web apps, and mobile app independently deployable.

The migration is complete when:

- A clean checkout installs with one documented command and one root `package-lock.json`.
- Every app is a named root workspace with root commands for development, type checking, tests, and its applicable build or export.
- CI checks every affected app and validates the API contract on pull requests. The backend workflow runs from the repository's `.github/workflows` directory.
- API response and request types used by clients come from a checked, generated contract. Platform-specific HTTP, cookie, and storage implementations stay in their apps.
- Each deployment has a documented root directory, build command, environment mapping, and smoke check.
- Existing user routes, API paths, migrations, demo workflows, and production behavior remain intact during folder moves.

This is a repository and tooling migration. It does not include changing payment semantics, replacing authentication, redesigning the apps, upgrading every framework at once, or replaying migrations against the configured production database.

## 2. Current baseline

| Area               | Current state                                                                                                                                            | Consequence                                                                   |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Root               | No root package manifest or task entry point; `README.md` lists four separate installs                                                                   | No single clean-checkout workflow                                             |
| Package management | npm lockfiles in `backend`, `driver-app`, `ecommernce`, and `fleet-own`; vendor also has a pnpm lockfile                                                 | Multiple dependency graphs and ambiguous vendor install                       |
| Backend            | `backend/package.json` is an npm workspace for `backend/apps/*`; scripts and OpenAPI generation assume backend-relative paths                            | Nested workspace and path assumptions must be migrated deliberately           |
| CI                 | Root `.github/workflows/fleet-owner.yml` checks fleet; `backend/.github/workflows/backend-check.yml` is nested; vendor and driver have no root workflows | Most changes have no repository-level verification                            |
| API contract       | Backend generates `docs/api/openapi.yaml` using route scanning plus documented metadata; clients maintain separate API clients and types                 | The spec must be checked for accuracy before client generation becomes a gate |
| Runtime            | Fleet recommends Node 26; API accepts Node 24+; vendor and Expo have separate framework constraints                                                      | One Node version must be proven across all apps before it is pinned at root   |
| Deployment         | App-specific environment templates and API base URL names differ; deployment roots will change after moves                                               | Renames can break builds or runtime configuration                             |
| Reference assets   | Historical ZIPs, design exports, and documents are mixed with app source                                                                                 | Harder navigation and unnecessary checkout weight                             |

Baseline evidence at Phase 0: root `README.md`, each app's `package.json`, the then-current `backend/scripts/generate-openapi.mjs`, and the two workflow files. These paths record the pre-migration layout.

## 3. Decisions

### Package manager and task runner

Use **npm workspaces** initially. The backend and three apps already have npm manifests and lockfiles. Expo supports npm workspaces, so switching the package manager and moving folders in one step would add avoidable risk. Root `package.json` owns the workspace list and `packageManager`; one root lockfile owns installation. Use `npm run <script> --workspace=<name>` and short root scripts for common tasks. Do not add Turborepo in the first migration. Reassess task caching once the baseline CI duration and package dependency graph are measured.

### Dependency policy

Each app declares its own runtime dependencies. Align duplicate dependencies only where frameworks permit it. In particular, Expo's React/React Native versions must follow its SDK compatibility checks; a vendor or fleet Next.js upgrade is a separate change. Do not use root overrides to force a single version merely to deduplicate the lockfile. Root dev dependencies are limited to tools genuinely used across workspaces.

### Shared code policy

Start with `api-contract` and tooling configuration. Keep React components, auth/session storage, HTTP clients, database entities, and app-specific business workflows in their apps. Add a pure `shared-domain` package only after two apps actually need the same stable logic. Do not create a shared UI package during this migration.

### Deployment policy

Keep four independent deployable units. Changing a folder name does not change a public URL or API route. Update deployment root directories and build settings as part of the same phase as the corresponding move, verify a staging deployment, then cut over that app. Database migrations remain a separate controlled operation.

## 4. Target structure

```text
vt/
├── apps/
│   ├── api/                  # backend/apps/api
│   ├── fleet-owner/          # fleet-own
│   ├── vendor-web/           # ecommernce
│   └── driver/               # driver-app (Expo)
├── packages/
│   ├── api-contract/         # verified OpenAPI artifact and generated TS types
│   └── config/               # reusable lint/TS presets where compatible
├── infra/
│   └── database/             # ordered SQL migrations and DB tooling
├── data/
│   └── reference/            # backend reference/import data, if still required
├── docs/
│   ├── architecture/
│   ├── api/
│   ├── operations/
│   └── archive/              # historical plans, designs, and source snapshots
├── scripts/                   # repository-level checks and orchestration
├── .github/workflows/         # all repository CI workflows
├── .gitignore
├── .nvmrc                     # after runtime compatibility is proven
├── package.json               # private npm workspace, root commands
├── package-lock.json          # only dependency lockfile
└── README.md                  # one onboarding path and app command table
```

Keep app-local `.env.example`, framework configuration, and app-specific docs next to the app. The API contract package must not import server code. Both Next apps can consume a local typed package through their supported monorepo transpilation configuration if required. Expo's Metro configuration should use its supported workspace behavior rather than hard-coded `node_modules` paths.

## 5. Migration phases and gates

Each phase is a separate, reviewable pull request. Merge only with a clean checkout and its stated checks passing. Do not combine dependency upgrades with folder moves.

### Phase 0 — Record the baseline and deployment inventory

1. Start from updated `main` after the fleet migration is merged.
2. Run and record current install, typecheck, test, build/export, and smoke commands for all four projects. Distinguish commands requiring credentials or a database from safe PR checks.
3. Record deployment projects, current root directories, build commands, Node versions, environment variable names, public URLs, and owners. Record names and scopes, not secret values.
4. Inventory backend script references to `backend/`, `../../scripts`, `.env`, `docs/api`, `data`, and `supabase`. Inventory native package and Metro assumptions in the driver app.
5. Confirm which tracked archives and generated assets are still needed before moving or removing them.

**Gate:** Baseline report includes results and existing failures. No application behavior or deployment configuration changes.

### Phase 1 — Add root workspaces without moving source

1. Create a private root `package.json` listing the existing app paths: `backend/apps/api`, `fleet-own`, `ecommernce`, and `driver-app`. Give every app a stable `@vt/*` package name.
2. Select a root Node version only after checking the API, both Next apps, and Expo against their declared engines and `expo-doctor`. Keep Expo package versions SDK-compatible.
3. Generate a single root npm lockfile with the selected npm version. Remove the four nested npm lockfiles and vendor pnpm lock/workspace config in the same commit. Keep the vendor `.npmrc` only if an npm-compatible setting is actually needed.
4. Replace backend root workspace commands with root scripts or small repository scripts. Keep API source and backend support files at their existing paths for this phase.
5. Add root commands such as `dev:api`, `dev:fleet`, `dev:vendor`, `dev:driver`, `check`, and `build`. Avoid a command that silently skips a failing app.
6. Verify install from a fresh checkout with `npm ci` at the root. Check `npm ls` for duplicate React/React Native and missing declarations; resolve only failures caused by workspace linking.

**Gate:** One lockfile; root `npm ci`; all existing typecheck, test, build/export, and local smoke commands pass. No folder or deployment root has changed.

### Phase 2 — Make CI cover the whole repository

**Implementation:** Complete and merged through PRs #6 and #7. All six verification contexts pass for affected code and remain present as skipped-success contexts for unaffected code.

1. Move `backend/.github/workflows/backend-check.yml` to root `.github/workflows/` and fix its paths, cache key, working directory, and Node setup. The nested file currently does not run as a repository workflow.
2. Convert fleet CI to the root install and workspace command while preserving its existing build/test checks.
3. Add vendor CI for type checking, lint after repairing its script if needed, and production build. Add driver CI for type checking, its current tests, `expo-doctor`, and a safe export or bundle check. Keep signed native builds as release/staging checks, not mandatory credential-bearing PR jobs.
4. Run backend OpenAPI freshness, contract checks, representative unit tests, and API build. Add a separate isolated PostgreSQL integration job for migration replay and API integration tests once its setup is deterministic; never point PR CI at the configured live database.
5. Use path filters or change detection so independent app changes do not trigger every expensive job, while edits to root lockfile, contract, shared config, or CI trigger all affected consumers.

**Gate:** A test PR touching each app triggers its expected check. A contract or lockfile change triggers every dependent check. Required checks are configured before structural moves.

### Phase 3 — Move apps one at a time

Use `git mv` and preserve app history. Suggested order: fleet owner, vendor web, driver, then API. A separate PR for each makes deployment and rollback manageable.

For each app:

1. Move it to the target `apps/` path with minimal code changes.
2. Update root workspace paths, CI filters, TypeScript aliases, local scripts, tests, and README commands.
3. Verify app-specific assets and configuration: Next build output and route map for web; Expo Router, Metro, fonts/assets, and native module resolution for driver; OpenAPI and script-relative paths for API.
4. Update staging deployment root and build settings. Run its smoke journey. Change production deployment settings only after staging passes.
5. Preserve existing environment values in the deployment platform; document the new file and root paths. No secrets enter Git.

For the API move, explicitly update `config.ts` dotenv lookup, backend scripts that use `import.meta.dirname`, OpenAPI source/output paths, migration paths, serverless configuration, and worker entry points. Do not move database migrations in the same PR as the API runtime.

**Gate per app:** Existing external URL and routes still work; clean root install and CI pass; staging smoke passes; production deployment starts and responds; documented rollback is the previous deployment/root setting plus commit revert.

### Phase 4 — Make the API contract consumable

**Implementation:** In progress. The foundation slice adds the type-only
`@vt/api-contract` workspace, deterministic generation/freshness checks,
contract-triggered CI for every client, and verified fleet-vehicle aliases used
by the fleet adapter. The vendor catalogue read slice now covers public lot
filters and records plus commodity and unit references. The first driver slice
types notification inbox records and durable read acknowledgements. Further
vendor and driver slices remain separate follow-up PRs.

1. Audit the generated OpenAPI against actual API handlers and response envelopes. The current generator scans route source and supplements it with hand-maintained documentation, so treat it as an inventory until request/response schemas are verified.
2. Move the verified contract to `packages/api-contract/` or generate it there from an API-owned source. Add a deterministic `generate` command and CI freshness check.
3. Generate TypeScript request/response types only. Keep each client's auth, cookies, token storage, retries, idempotency keys, and transport adapter platform-specific.
4. Convert one narrow vertical slice first (for example fleet vehicles). Add contract tests for that slice, then migrate vendor and driver slices in small PRs.
5. Document versioning: an API breaking change must update the contract and all affected clients in the same PR or use a compatible API transition period.

**Gate:** A deliberate API shape mismatch fails CI; all three clients still complete their representative API flows. No shared package imports database or Express internals.

### Phase 5 — Consolidate infrastructure, docs, and configuration

1. **Merged in PR #19:** Move ordered migrations from `backend/supabase` to `infra/database`, update runner paths, verify checksums, and replay against an isolated database. No production replay was part of the move.
2. Move backend operational scripts and reference data only after tracing consumers; keep task-specific scripts next to the API when they are not root-level tools.
3. Create an environment matrix for API, fleet, vendor, and driver: name, purpose, public/server scope, local template, staging/production owner, and validation rule. Standardize equivalent API URL names gradually; preserve old names until all deployments have moved.
4. Consolidate current guides under `docs/`; put historical plans, ZIPs, and design exports in `docs/archive/` or remove redundant copies after review. Do not rewrite Git history to remove small archives during this migration.
5. Add root onboarding, architecture, troubleshooting, release, and rollback guides. Keep app-specific runbooks beside their apps.

**Gate:** New contributor setup works from the root README. Deployment and database procedures work from the new paths. No secret values are committed.

### Phase 6 — Stabilize and decide whether more tooling is warranted

1. Run a complete staging journey across vendor, fleet, driver, and API using non-production accounts and data. Include sign-in, one read and one mutation per client, and a worker or asynchronous event.
2. Measure clean and cached CI time, install time, duplicated dependencies, and build failures for several PRs.
3. Add a task runner/cache only if these measurements justify it. Add `shared-domain` only for repeated, pure cross-app logic with a clear owner and tests.
4. Remove temporary compatibility scripts and old path references after all deployments have used the new layout successfully.

**Gate:** Final definition of done in section 1 is satisfied and the old folder paths are no longer required by CI, deployments, docs, or scripts.

## 6. Verification matrix

| Change                          | Minimum local check                     | PR CI                                   | Staging/release check                                              |
| ------------------------------- | --------------------------------------- | --------------------------------------- | ------------------------------------------------------------------ |
| Root workspace or lockfile      | Clean root `npm ci`; all app typechecks | All app jobs                            | One smoke per app                                                  |
| Fleet or vendor source          | Typecheck, tests if present, Next build | App job                                 | Sign-in, deep link, key page, API request                          |
| Driver source/native dependency | Typecheck, tests, Expo diagnosis/export | Driver job                              | Development/native build and device smoke when native code changes |
| API source                      | Typecheck, tests, build, contract check | API job; isolated DB job for DB changes | Health, auth, representative read/write, worker                    |
| Contract                        | Generate/check, compile all consumers   | API plus all client jobs                | Cross-app request/response smoke                                   |
| Database migrations             | Checksum check and isolated replay      | DB integration job                      | Reviewed migration, backup/restore readiness, controlled deploy    |
| Deployment configuration        | Build using target root and env names   | Config validation where possible        | Staging deploy before production cutover                           |

## 7. Main risks and responses

| Risk                                                                      | Response                                                                                                                                  |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Expo native dependency or Metro resolution fails under a root install     | Validate workspace install and `expo-doctor` before moving driver; use supported Expo Metro config; do not force dependency deduplication |
| Backend scripts and dotenv paths break after API move                     | Inventory and test every path-dependent script; move API last; keep migrations separate                                                   |
| Existing OpenAPI inventory is incomplete or inaccurate                    | Verify schemas per endpoint slice before generating client types; retain current adapters during transition                               |
| Deployment builds from the wrong directory or loses environment variables | Record settings first, cut over one app at a time, test staging, retain prior deployment settings for rollback                            |
| Root install changes versions unexpectedly                                | Pin npm/Node after compatibility check; review lockfile diff; run clean `npm ci` and app builds before merging                            |
| Shared package creates web/native bundling conflicts                      | Start with type-only contract; keep runtime code platform-local; test each consumer before adding shared logic                            |
| CI uses the live database or credentials                                  | Keep PR jobs credential-free with an isolated database; restrict staging smoke and release secrets to protected environments              |

## 8. Delivery slices and rough effort

These are planning estimates for one engineer with access to deployment settings; refine after Phase 0.

| Slice                                                | Estimate  | Reviewable output                                  |
| ---------------------------------------------------- | --------- | -------------------------------------------------- |
| Baseline and deployment inventory                    | 1–2 days  | Commands, failures, environment/deployment matrix  |
| Root npm workspace and lockfile                      | 2–4 days  | One install, root scripts, unchanged app locations |
| CI coverage                                          | 2–3 days  | Root API, fleet, vendor, driver checks             |
| Four app moves and deployment cutovers               | 4–8 days  | One PR and staging smoke per app                   |
| Verified contract and first client slice             | 3–5 days  | Generated types and one end-to-end consumer        |
| Remaining client contract slices, infra/docs cleanup | Iterative | Small feature-area PRs with contract checks        |

Do not treat the estimate as a reason to combine phases. The clean install, CI, and deployment gates determine when to proceed.

## 9. Decision log to complete during implementation

- Root runtime: Node 26 and npm 11.17.0, verified across the API, both Next.js apps, and Expo SDK 58.
- Owner and exact setup for each deployment project and protected environment.
- Which backend reference data and historical design assets remain operational inputs.
- Which API endpoints have verified schemas and are ready for generated client types.
- Whether measurable CI cost warrants a task runner or remote cache.

## References

- [npm workspaces](https://docs.npmjs.com/cli/using-npm/workspaces/)
- [Expo monorepo guidance](https://docs.expo.dev/guides/monorepos/)
- [Next.js local package transpilation](https://nextjs.org/docs/app/api-reference/config/next-config-js/transpilePackages)
