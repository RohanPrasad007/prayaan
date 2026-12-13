# Remaining-route pooling verification — 12 December 2026

Task: [#356](https://trello.com/c/RttRFgUU). Implementation branch: `feat/repeated-planned-pooling`. [Independent Rohan QA](https://trello.com/c/rCltIEHY) is assigned and remains in Review. Implementation: [PR522](https://github.com/LaKsHaY5280/vt/pull/522). Canonical migration189 is applied and verified. Independent QA remains Review; hosted activation is deferred. [Architecture](../architecture/remaining-route-pooling.md) defines the behavior.

## Evidence completed so far

- Domain tests cover repeated insertion, completed-prefix preservation, drop-released occupancy, exact/excess capacity, unknown equivalents, genuine reviews, road failures/search bounds, existing pickup targets/deadlines, conditional Seller readiness and exact remaining paise.
- Fleet component tests cover explicit action identity, unready-but-plannable cargo, conditional ETA, release reason, excluding loaded cargo from release selection, query failures, scope resets and uncertain claim retries.
- Driver component tests cover waiting without PIN/departure, stop/revision-bound code entry and stale-route refresh alongside existing per-Buyer receipt isolation.
- A disposable Windows PostgreSQL17/PostGIS cluster listens only on loopback. Full migration replay and real restricted `prayaan_api` HTTP/RLS fixtures exercise two and three consignments, concurrent claims, replay, physical gates, repeated revisions, unpicked release/reassignment, completed-history immutability, exact allocations and independent receiver/Buyer account handovers. Road responses and prerequisite media/document rows are controlled fixtures, not external-provider or real-upload acceptance.

## Local results

| Check                          | Result                                                                                              |
| ------------------------------ | --------------------------------------------------------------------------------------------------- |
| API unit/routes/domain         | 581 tests / 91 files passed                                                                         |
| Fleet complete suite           | 532 tests / 79 files passed                                                                         |
| Driver affected screen suites  | 34 tests / 3 files passed                                                                           |
| Real HTTP/runtime-RLS journeys | 3 passed on disposable PostgreSQL17/PostGIS                                                         |
| Production-build browser       | 4 desktop/mobile ADD/REMOVE journeys passed                                                         |
| Accessibility                  | No serious/critical axe findings in the pooling panel                                               |
| Build/type checks              | API build and Fleet/Driver typechecks passed                                                        |
| Lint                           | Fleet clean; Driver no errors, existing warning backlog remains                                     |
| Localization                   | 4 checks passed                                                                                     |
| Canonical preflight            | Correct project verified; migration189 applied, source checksum matches, zero duplicate memberships |

Browser media is generated at `test-results/pooling-ADD-desktop.png`, `pooling-ADD-mobile.png`, `pooling-REMOVE-desktop.png` and `pooling-REMOVE-mobile.png` (ignored local artifacts). Screenshots were reviewed; these controlled responses do not establish signed-in backend/device acceptance. Local database replay uses only loopback and does not stub shared VT readiness or document functions. Negative tests also cover expired subscription, stale removed-stop writes, loaded-cargo release rejection, app/business denial and no early Driver resource release. Final unpicked release closes a trip only after all carried cargo has Buyer confirmation. Real worker fan-out delivers exactly one operation-specific notice to the assigned Driver, including after the assignment closes; external realtime and analytics are mocked in this fixture and are not provider-delivery evidence.

## Canonical database and remaining acceptance

Forward migration `20261212018900_remaining_route_pooling.sql` was applied to vt-staging / tester / akshaytester5280@gmail.com / `aqziacloliklfqxvtzjj` on 12 December 2026 after disposable rehearsal and duplicate preflight. A separate read-only check confirmed the exact source checksum (LF/CRLF compatible), unique cargo membership and trip revision indexes, all three active history guards, restricted runtime release permission and no anonymous release permission. Existing business rows were not repaired or seeded.

[PR522](https://github.com/LaKsHaY5280/vt/pull/522) contains the implementation, paired clients, contracts and documentation. [Rohan QA](https://trello.com/c/rCltIEHY) is assigned and remains Review/incomplete. Local controlled checks are complete; no installed Android journey, actual external provider delivery or hosted acceptance is claimed. Vercel reports the existing account deployment block; activation remains deferred to 13 December 2026. No new environment variable or dependency is required.

Use the matching API, worker, Fleet and Driver revision for independent QA. Exercise current-stop navigation, actual sign-in, foreground readiness polling, stale offline writes, explicit release/reassignment, business isolation and individual Buyer receipts. The legacy two-order planner tests remain regression evidence only; the new planner, restricted SQL journeys and paired-client tests establish the new bounded implementation.
