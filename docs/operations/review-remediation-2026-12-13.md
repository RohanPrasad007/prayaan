# Review remediation — 13 December 2026

Implementation: [review remediation](https://trello.com/c/gu6fNy48).
Baseline: [project review](project-review-2026-12-13.md), followed by
transaction authorization [PR541](https://github.com/LaKsHaY5280/vt/pull/541).
Local fixes, external release gates and retained product boundaries are separate.

## Delivered changes

| Finding                       | Remediation                                                                                                                                                                                                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Five browser failures         | Controlled time covers the existing five-second focus budget and thirty-second throttle. Assertions retain hidden private content, no extra cooldown reads, renewed resolution, preserved drafts and revoked-access denial. Full Fleet/Vendor browser run102/102 passes. |
| Incomplete unit discovery     | Vitest projects replace the manual file allowlist. Unit discovery covers all src tests except classified integrations. 747 tests/127files pass, compared with652/99 after PR541.                                                                                         |
| Accidental shared fixtures    | Units use synthetic SMTP settings and non-serving loopback SQL addresses. Unmocked external HTTP is rejected. Integration setup refuses non-loopback owner/runtime URLs or a database without a test name before fixture setup.                                          |
| Existing approved-staff smoke | Separate connected-smoke project preserves the rollback-only existing-staff test, guarded to canonical VT and excluded from ordinary unit/integration commands.                                                                                                          |
| Test deadlines                | Migration CLI outer deadline20seconds exceeds its10-second child deadline; unit deadlines15seconds. Browser concurrency is capped at two. All159 browser checks pass.                                                                                                    |
| Secret scan                   | Exact reviewed historical validation-prose fingerprint added to .gitleaksignore. Full history scan passes; rules and other paths remain active.                                                                                                                          |
| Windows commit hook           | lint-staged uses a 6,000-character argument budget so large staged changes format in bounded batches rather than exceeding the command-line limit.                                                                                                                       |
| Version drift                 | Root/API Supabase are both2.120.0. API joins the @vt/api-contract managed rule. Managed check and lock dry run pass. No native dependency downgrade.                                                                                                                     |
| Unused code                   | Removed Vendor's unused zustand declaration, proven-unused export aliases,133 Driver import specifiers and an unused draft handler/state. Road-map browser tests are Knip entries. No unused files, dependencies or unlisted dependencies remain.                        |
| Driver lint                   | Fixed unused code and a stale shipment-loader session-status read. E-way generation follows manual refresh revision. Help search receives an explicit locale, tested without mutating saved language. All available linters pass without warnings.                       |
| Worker diagnostics            | integrations:check reports completionStatus, lastCompletedAt and WORKER_STALE, and exits nonzero for stale/missing expected completion or conflicting schedules. A local child-CLI test verifies stale/fresh states and restores its fixture.                            |
| PIN data                      | Existing authenticated official OGD importer completed on canonical VT; details below.                                                                                                                                                                                   |
| Current docs                  | Updated status, commands/test safety, dependency policy, lint rationale, scanner triage and invitation-versus-hold guidance. Dated audit evidence remains history.                                                                                                       |

The lint configuration has narrow no-require-imports style exceptions for Jest
factories/setup and four native adapters that synchronously probe optional modules
inside guarded paths. The rule remains active elsewhere. No unused-variable or
Hooks rule was disabled. This preserves unavailable-module recovery and mock
initialization; runtime permission and authentication checks are unchanged.

## Official PIN reference import

Only shared target: vt-staging / tester / akshaytester5280@gmail.com /
aqziacloliklfqxvtzjj. The existing server-only OGD key was used; no new key or
environment variable was created or exposed.

`npm run import:pins:api --workspace=@vt/api` fetched the stable paginated resource
5c2f62fe-5afa-4119-a499-fec9d604d5bd. Source metadata dates it3October2025.
The165,627 source records produced165,618 unique office rows,19,586 distinct
PINs and37 state/territory labels, with zero invalid rows skipped. Nine duplicate
rows were deduplicated by the existing unique constraint. Known PIN400001 returns
Mumbai/Maharashtra offices with that source date.

The existing importer validates stable metadata, completeness and mapping before
committing an atomic dated replacement. No migration, business fixture or
application setting changed. This is a dated postal directory, not2026 street/gate
verification; the endpoint retains addressVerified:false. Provenance is the
authenticated API snapshot, not the public landing page's empty/sandbox wrapper.

## Worker remains externally blocked

Shared metadata shows one active prayaan-worker job at */2 * * * *.
Recent net HTTP responses return402 at the same intervals. The configured API
host's /health also returns402 with X-Vercel-Error:DEPLOYMENT_DISABLED.
Last completion remains13December02:00:42 IST. Cron's succeeded status means
request submission, not successful application work.

The updated diagnostic correctly returns unavailable/WORKER_STALE and exit1 on
the shared environment. This is expected failure evidence, not green readiness.
The [existing release/worker gate](https://trello.com/c/9h7BYM2W) stays open.
Recovery needs an available matching hosted API/worker revision, consecutive
successful ticks and real queue readback. No plan purchase, legacy activation or
fabricated completion heartbeat is part of this remediation.

## Retained dependencies and maintenance inventory

The final production-tree audit still has24 moderate affected-package entries,
zero high and zero critical. These are transitive Expo/Jest/glob/minimatch and
react-native-svg/css-select/css-what chains, not24 separate proven exploits.
Suggested Expo downgrades and incompatible transitive majors are not applied.
Expo58 recommends the current native SVG release; its latest patch still retains
the affected CSS dependency range. Compatible upstream updates and native
acceptance remain a dependency-maintenance gate. No forced override is committed;
the dependency audit is not described as clean.

No Driver use of remote SvgUri/SvgXml/SvgCss input was found. This narrows the
observed surface without proving every transitive advisory harmless. References:
[Expo58 SVG guidance](https://docs.expo.dev/versions/v58.0.0/sdk/svg/),
[css-what recursion](https://github.com/advisories/GHSA-2xp8-p559-r942),
[minimatch amplification](https://github.com/advisories/GHSA-g3hv-75wg-m249).

Knip remains diagnostic:93 unused exports,102 exported types and25 duplicate
exports remain after targeted cleanup, including public contract/model surfaces
and named/default route exports used by tests and Next entry points. Individual
review remains; no blanket ignore or deletion of shared UI components was used.

Local Sentry/PostHog/Redis/Turnstile/push settings remain opt-in under the
[tooling plan](../development/tooling-implementation-plan.md). Missing settings
are not replaced with invented credentials or claimed delivery. Device push/
camera/GPS, real-inbox email, authentic e-way evidence and bank settlement retain
independent acceptance. The labelled commercial pilot and passenger-car routing
limitations remain product boundaries.

## Verification

| Check                                 | Result                                                                                           |
| ------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Root npm test                         | Pass:747 API,414 Driver,582 Fleet,753 Vendor,5 shared UI and5 DB-target tests                    |
| Fleet/Vendor Chromium                 | 102/102 pass                                                                                     |
| Admin Chromium                        | 57/57 pass                                                                                       |
| Selected local PostgreSQL/HTTP/RLS    | 19/19 across eight files, including booking, worker diagnostics and saturated-pool authorization |
| Workspace types and available linters | Pass; zero lint warnings with the documented require-style exceptions                            |
| API and three Next builds             | Pass                                                                                             |
| Android JS/Hermes export              | Pass; sibling output/remediation-driver-android, not native-device acceptance                    |
| Contracts/env/versions/localization   | Pass                                                                                             |
| Clean-install lock validation         | npm ci --dry-run --ignore-scripts passes                                                         |
| Full history secret scan              | Pass after exact fingerprint triage                                                              |
| Shared readiness                      | Expected exit1: worker402/stale completion; PIN directory ready                                  |

All mutation-based test fixtures used the disposable loopback database with
restricted prayaan_api runtime and cleanup/rollback. No test used shared
business/staff data or uploaded provider objects. The only shared write was the
validated public postal-reference import. Logs/artifacts are under the ignored
sibling output directory as remediation-*.
