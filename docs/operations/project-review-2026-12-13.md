# Project review — 13 December 2026

Subsequent [remediation and remaining gates](review-remediation-2026-12-13.md)
supersede the baseline findings below. Keep the dated failed runs as history;
current verification and explicit blockers are in that follow-up.

Reviewed main `959b2155cc806c3e47cd2b1be1ef036e1dc3f476` after PR539.
Shared read-only inspection used only vt-staging in tester under
akshaytester5280@gmail.com (`aqziacloliklfqxvtzjj`). Owner/runtime project
identities and the Storage host matched that canonical project.
This is a repository-wide verification and targeted source review of API/auth,
tenant boundaries, Admin authorization, transactions, background work, documents,
pooling, dependency policy and all four clients. It is not an assertion that
every line, live provider, hosted instance or native interaction was exercised.

## Priority findings

### P1: Nested authorization can exhaust the runtime connection pool

Subsequent implementation: [transaction-client reuse](../architecture/transaction-business-authorization.md)
and [verification](../testing/transaction-business-authorization-2026-12-13.md).
The finding below records the audited baseline; hosted activation is separate.

[Runtime pool](../../apps/api/src/db.ts) has four connections on Vercel and eight
locally, with a ten-second acquisition timeout. [requireBusiness](../../apps/api/src/http.ts)
always uses that pool, even when its caller already holds a transaction client.
Examples are packing-plan updates at consignment-packing.ts:70/88 and profile
updates at packing-profiles.ts:127. An AST inspection found 19 nested calls in
seven route modules, including offers, RFQs, direct bank and split delivery.

When concurrent transactions occupy every slot, each waits for another checkout
for authorization. Increasing the pool merely moves the concurrency threshold.
A read-only local PostgreSQL reproduction held four BEGIN transactions in a
four-slot pool and attempted four nested SELECTs. All four timed out at the
configured 500ms reproduction timeout (510ms elapsed); the application uses ten
seconds. This demonstrates pool starvation, not a PostgreSQL lock deadlock.
The reproduction wrote no business data and rolled back every transaction.

Fix authorization to accept/reuse the existing transaction client, or otherwise
remove nested checkouts while retaining current membership/capability checks.
Add simultaneous-request coverage using the real bounded pool. Existing HTTP
fixtures that substitute one client for both pool and transaction cannot expose
this failure mode.

### P1: Active worker schedule does not have a fresh completion heartbeat

Read-only shared-database inspection found one active `prayaan-worker` job,
scheduled `*/2 * * * *`. At inspection, its completion heartbeat was 5,134 seconds
old, about 86 minutes. [Heartbeat policy](../../apps/api/src/worker-heartbeat.ts)
marks an expected worker stale after 15 minutes. The latest recorded completion
was 12 December 20:30:42 UTC, or 13 December 02:00:42 IST.

Recover and verify the actual worker endpoint and matching deployed revision,
then demonstrate successive successful ticks and queue processing. An active
cron entry alone is insufficient. This review did not invoke a shared worker,
resend business email, alter schedules or establish why the endpoint failed.
Prior hosting restrictions are historical context, not a newly verified cause.

### P2: The full browser regression command is not green

`npm run test:e2e:web -- --workers=2` rebuilt Fleet and Vendor and ran 102
controlled Chromium scenarios: 97 passed, five failed:

- Fleet identity: account replacement followed by workspace ambiguity.
- Fleet registration: focus revalidation and failure recovery.
- Vendor identity: 429 and explicit resolver retry.
- Vendor profile: slow focus check followed by revoked access.
- Vendor identity: failed background check followed by slow focus retry.

Failures are in fleet-identity.spec.ts:263/374 and
vendor-identity.spec.ts:257/300/375.
All five reproduced in a focused rerun with one worker; this is not only a
parallel-run timeout. The two Fleet tests and the Vendor revocation
test request consecutive focus refreshes within the current five-second gate;
Vendor error assertions also expect old copy/retry behavior rather than the
current 30-second throttle presentation. See
[shared refresh gate](../../packages/ui/src/lib/session-refresh.ts).
Reconcile these scenarios with the approved budget using controlled browser time
and explicit failure/revocation assertions. Do not remove the security assertions
or bypass production throttling to obtain a green test. These failures do not by
themselves demonstrate tenant leakage; the precise post-budget behavior remains
to be verified by the corrected scenarios.

Admin's 57 browser scenarios initially returned 56 passes and one 30-second
Driver document-review timeout. That exact scenario passed alone with one worker
in five seconds. It is a reproducibility concern, not a confirmed KYC defect.

### P2: Default checks omit existing tests and fail under concurrent load

The root [API unit command](../../package.json) manually enumerates top-level
test files plus routes. It omits existing unit tests, including auth headers,
bank encryption, logging/redaction, observability, e-way gates, weight variance,
packing, stop linkage, Turnstile and worker heartbeat. Twelve omitted files were
explicitly run during this review: all 46 tests passed. Replace the growing
allowlist with explicit unit/integration classification so new tests are included
without accidentally running database-mutating suites against shared VT.

The initial root `npm test` returned 642/645 API passes. Email branding, app
branding and migration CLI tests exceeded their five-second outer timeout while
build/typecheck/lint were also running. All 14 tests in those three files passed
in a focused rerun. The migration test's child-process deadline is ten seconds,
already longer than its outer test timeout. Give expensive import/process tests
appropriate bounded deadlines and reduce unnecessary cold imports. Do not label
the initial complete command green based on focused reruns. Frontend suites were
run separately because the root command stops at API failure.

### P2: Secret scanning currently fails on documentation prose

`npm run secrets:check` scanned 947 commits and reported one generic-api-key
finding in docs/testing/consignment-trip-resolution-2026-12-12.md:42, historical
commit `dcbd52020a857f46115166c04a4f572f0e07c75b`. Both historical context and
current content are validation prose about build/type/lint/OpenAPI checks; no
credential was established. Triage this exact fingerprint, retaining history
scanning and redaction. Do not exclude all documentation or disable the rule.
The scanner remains nonzero until that precise false positive is resolved.

### P2: Dependency and code-maintenance work remains

`npm audit --omit=dev --json` reports 24 moderate affected-package entries,
zero high and zero critical. These are not 24 independent exploitable bugs.
The tree includes Expo/Jest/glob/minimatch and react-native-svg/css-select/css-what
chains. Some suggested fixes downgrade Expo or change Jest major versions;
do not apply automatic force fixes. Review reachable input and SDK compatibility.
Primary advisories include [css-what recursion](https://github.com/advisories/GHSA-2xp8-p559-r942)
and [minimatch amplification](https://github.com/advisories/GHSA-g3hv-75wg-m249).
This review did not establish a reachable exploit in VT.

Knip reports two unused files, one unused dependency, 141 unused exports,
100 exported types and 53 duplicate exports. Its two flagged files are the
separate road-map browser config/spec, so this category needs entrypoint
classification before deletion. Vendor's flagged dependency is zustand.
Driver lint has 200 warnings and no errors; other workspace linters pass.

The managed dependency check passes, but its policy does not cover all shared
declarations: root Supabase is 2.120.0 while API declares 2.118.0, and the API
declaration of @vt/api-contract is outside that package's managed workspace list.
Decide explicit compatibility exceptions or extend the policy; passing the
current managed check does not mean every dependency is unified.

### P2: Operational setup and status documentation have gaps

The read-only integrations check reports the shared ledger current through
`20261213019800_fleet_stop_proof_read.sql`, PostGIS/trigram present, and local
configuration present for SMTP, routing, official mandi, Realtime and Storage.
Configured is not verified provider delivery. It reports no local configuration
for Expo push, Turnstile, Sentry, Redis or PostHog; this does not establish the
contents of Vercel environment variables. The canonical PIN directory has no
source date: the reference endpoint returns UNAVAILABLE until imported. Mandi
coverage currently has one watched query, one observation and one reviewed
mapping; it does not demonstrate broad commodity/market coverage.

Some maintained architecture text still lags implementation. For example,
[automatic invitations](../architecture/pool-match-invitations.md) still calls
capacity holds/booking a separate Intake task, while
[capacity booking](../architecture/capacity-hold-booking.md) records its completed
implementation. The status page also mixes current entries with older counts.
Link superseding evidence consistently without rewriting dated test history.

## Design limits to keep visible

- Automatic matching checks one pair per worker tick. At the observed two-minute
  schedule this gives at most 30 pair checks/hour if that is the only caller,
  before failures and other work. Large queues need a measured bounded batch and
  fairness policy; increasing provider calls without budget controls is unsafe.
- Road providers use passenger-car routing. Physical dimensions, clearance and
  truck restrictions still need explicit Fleet review; a saved road line is not
  a truck-certified route.
- Demo subscriptions and simulated payment routes remain available in source.
  `/subscriptions/demo` can create ACTIVE_DEMO access without a payment provider
  or a production-only guard. This is retained pilot behavior, not evidence of a
  functioning paid subscription. Confirm the commercial release policy before
  making it an enforcement boundary. Direct bank remains independently recorded
  party confirmation, not automatic bank settlement verification.
- Native camera/GPS/background/push behavior, real SMTP inbox delivery, official
  e-way provenance, bank credit and paired hosted versions need their own evidence.

## Verification performed

| Check                                                                       | Result and limits                                                                                        |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| All workspace typechecks                                                    | Pass across API, four apps and shared packages                                                           |
| All available workspace linters                                             | Pass; Driver retains 200 warnings                                                                        |
| Driver unit/component suite                                                 | 413 tests / 61 suites pass; mocked native environment                                                    |
| Fleet suite                                                                 | 582 tests / 86 files pass                                                                                |
| Vendor suite                                                                | 753 tests / 103 files pass                                                                               |
| API default unit selection                                                  | Initial 642 pass / 3 timeout; focused 14/14 rerun passes                                                 |
| Additional omitted API units                                                | 46 tests / 12 files pass                                                                                 |
| Shared UI and DB-target guard                                               | Five tests each pass                                                                                     |
| Local PostgreSQL/HTTP/RLS                                                   | 15 tests / five files pass: split delivery, party e-way, active pooling, Admin and Fleet inbox isolation |
| API build                                                                   | Pass                                                                                                     |
| Fleet/Vendor production builds and browser tests                            | Builds pass; 97/102 scenarios pass                                                                       |
| Admin production build and browser tests                                    | Build passes; 56/57 initially pass; failed scenario passes alone                                         |
| Docs, env templates, managed dependencies, contract and localization checks | Pass; 358 Markdown files, 59 Driver route/component sources                                              |
| Dependency audit / Knip / secret scanner                                    | Findings above; not green gates                                                                          |
| Shared DB integrations                                                      | Read-only check current through migration198; configuration and missing setup recorded above             |
| Android export                                                              | Pass; Hermes bundle exported to sibling output/review-driver-android; no installation/device acceptance  |
| Android device                                                              | `adb devices -l` reports no attached device; no native interaction acceptance                            |

Local integration tests used only the existing loopback `vt_split_integrated_test`
database with restricted prayaan_api runtime. Party-file storage and roads used
controlled adapters. No shared business fixtures, private Storage files or real
staff grants were modified. The local PostgreSQL server was stopped afterward.
Detailed logs are under the ignored sibling output directory as review-*.log;
browser failure traces remain in their ignored test-results directories.

## Recommended order

Fix nested runtime checkouts first; restore a verifiably completing worker next.
Then reconcile the five browser regressions, make unit discovery complete and
remove the exact scanner false positive. Follow with provider configuration/PIN
coverage, compatible advisory remediation and current documentation reconciliation.
Independent hosted/device/provider acceptance stays open. No runtime defect is
declared fixed by this review document.
