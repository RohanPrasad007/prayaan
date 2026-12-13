# Fleet canonical-road rollout — 10 December 2026

**Subsequent shared rollout,11December:** canonical migrations167–171 are now applied with an explicit reviewed external-source exception. [Current rollout and installed-schema evidence](../operations/migration-rollout-2026-12-11.md) supersedes pending-schema statements in the original test snapshot below. Historical rollback tests remain historical; Android/hosted/independent acceptance is not implied.

Scope: [operating bases, directed corridors, booked stops and road provenance](../architecture/fleet-operating-corridors.md).
Implementation: [PR #439](https://github.com/LaKsHaY5280/vt/pull/439), [Trello card](https://trello.com/c/boZuJQ9o), branch
`feat/fleet-canonical-road-rollout` based on merged `4110561` (PR #438).
Checks cover implementation commit `385c8db`; subsequent documentation-only edits do not change that tested code. The implementation and separate QA cards retain the exact merge revision.

## Verified locally

| Check                                | Result                      | What it establishes                                                                                                                                                                                                                                     |
| ------------------------------------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API deterministic unit/HTTP suite    | 252 tests / 49 files passed | Corridor owner/business/version guards, provider failures, stale booked references, source handling and existing planning/capacity regressions                                                                                                          |
| Complete Fleet Vitest suite          | 393 tests / 62 files passed | New base confirmation retry, same-PIN gates, stop ordering/loaded membership, malformed geometry, exact partial-dispatch recovery and existing Fleet regressions                                                                                        |
| Connected corridor SQL fixture       | 1 passed                    | Real runtime RLS, separate directional/same-PIN identities, foreign-business FK rejection and no spatial-to-city fallback                                                                                                                               |
| Connected corridor HTTP fixture      | 1 passed                    | Real Express handlers, current confirmed snapshot resolution, owner/business isolation, duplicate/stale writes, explicit provider-fixture preview and versioned deletion                                                                                |
| Connected document/e-POD fixture     | 1 passed                    | Commercial packet isolation, booked gate fields, Fleet-only saved road summary, PDF generation, delivery proof and existing email-job recovery without live mail                                                                                        |
| Full local Chromium web suite        | 23 passed                   | Production Fleet/Vendor builds, owner/member operating-area workflow, failed confirmation retry without duplicate base, provider unavailable/retry, same-PIN choices, removal confirmation, auth guards, existing catalogue/visual checks and axe scans |
| API TypeScript and production build  | Passed                      | Compiled API and test sources; there is no API workspace ESLint script                                                                                                                                                                                  |
| Fleet TypeScript and ESLint          | Passed                      | No lint errors or warnings in the final checked Fleet tree                                                                                                                                                                                              |
| OpenAPI and generated contract drift | Passed                      | Canonical create/update Zod inputs, selected-business/version queries and road/packet response inventory                                                                                                                                                |

The Chromium operating-area checks use controlled HTTP fixtures. They prove UI
integration and accessibility behavior, not real sign-in, provider entitlement
or a deployed artifact. The connected corridor HTTP test uses real PostgreSQL
and `vt_api` RLS on one connection, with provider output explicitly
controlled; it does not consume live routing credits.

Both corridor DB tests install migration 167 only inside their own transaction
when absent, then roll back every schema change and synthetic row. They switch
to the restricted role and exercise actual constraints/policies. They do not
apply DDL to the shared release target or constitute a migration-from-zero run.

## Findings fixed during verification

- Removed synthetic trip/request/driver/vehicle/price fallbacks from the connected
  assignment adapter and removed local post-success resource-state writes.
- Required real selected request→consignment identities and exact recovered
  cargo/vehicle/gate/leg matches. A route conflict no longer silently succeeds.
- Bound new trip creation to the selected Fleet business, stopped a continuing
  dispatch when the workspace changes, and rejected cancelled/completed recovery.
- Added explicit stop confirmation, pickup-before-own-drop and loaded-leg
  recalculation; malformed or missing pins cannot become a route.
- Held assignment data loading until session initialization completes. The full
  suite caught an early anonymous mount consuming a retry/error read; the fixed
  final suite passes all 393 tests.
- Added stale-version rechecks to current booked-road references, trip road
  reads and packet provenance rather than displaying a mixed revision.
- Preserved provider-only geometry and kept full pooled road details out of
  commercial-party packets.

The first document fixture run timed out with a dropped database connection.
Its exact synthetic account/business/trip/order graph was verified and cleaned;
no customer graph was targeted. A retry passed, and the final three-file DB run
passed again. The fixture now bounds SQL and loopback requests so a future
connection failure can reach cleanup. The transient connection failure is not
being described as proof of a product defect or as a successful initial run.

## Database and release gate

All connected checks use **vt-staging**, **tester**,
**akshaytester5280@gmail.com**, project `aqziacloliklfqxvtzjj`.
The shared migration ledger remains through **166**. **167 is intentionally
pending**: its directed gate indexes replace the full city-pair uniqueness
assumed by an older API upsert. Apply it with matching API/Fleet artifacts at
the coordinated release, deferred to **13 December 2026**. The new local handlers
must not be mixed with the old shared schema. See [deployment](../deployment/README.md).

No current hosted deployment or installed Android build is certified here.
No live truck-access certification, general post-handover rerouting, official
e-way issuance, bank settlement or physical handover was invented. Historical
completed routes were neither repaired nor re-confirmed by these checks.

## Independent QA handoff

Rohan's linked Review card must use the merged revision and matching schema.
Its acceptance includes two Fleet businesses under one dispatcher and a separate
account; owner/member controls; two gates sharing a PIN; reverse direction;
unconfirmed/stale pins; directed source/distance/version displays; provider/quota
failure; stop reorder and per-leg capacity rejection; interrupted dispatch
recovery without duplicate cargo; wrong-workspace/cancelled retries; and packet
privacy/downloads. Record screenshots, request/error codes, business context,
artifact revision, migration head and any failure. Local implementation checks
do not close his independent QA card or authorize moving Lakshay's card to Done.

PR #439 received Vercel failure statuses pointing to the account deployment block for all four projects; these are not passing deployment checks. The current branch rule requires no status contexts or PR approvals, and its enforcement was not changed. Local verification is recorded separately above.
