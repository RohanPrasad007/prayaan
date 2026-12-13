# Admin entity verification — 11 December 2026

**Subsequent disposition — 11 December:** Lakshay explicitly approved closure of the implemented cards; the original implementation was moved to Done. Independent Rohan QA remains open unless separately evidenced. This does not change the recorded test results or establish hosted/device acceptance. See [current status](../status.md).

Implementation card: [Admin/API entity verification](https://trello.com/c/iaARPzX8). [Workflow, API and migration boundaries](../architecture/admin-entity-verification.md).

## Local and connected evidence

- Rollback rehearsal validates migrations, runtime-role self-approval denial, identity-revision invalidation and unavailable readiness. Temporary fixture grants roll back. Migrations 172 and 173 are applied to canonical `vt-staging` in `tester` under `akshaytester5280@gmail.com`, project `aqziacloliklfqxvtzjj`.
- Real loopback HTTP/Postgres/RLS/private Storage tests cover nonstaff denial; missing documents and short reasons; independent Driver/Vehicle approval; missing stored objects; audit; replay without a second mutation; stale and concurrent decisions; replacement and negative-review invalidation; and all four retired approval endpoints. Fixtures use synthetic PNGs and isolated users/businesses; cleanup removes their rows, audit/idempotency records and objects.
- Existing manual-review tests retain private signed downloads, independence, expiry/latest-decision rules, forgery handling and trip readiness. Passing document reviews alone now remain insufficient until explicit entity approval.
- Fleet tests cover removed review controls, rejected self-approval adapters, legacy DEMO pending mapping and retained required upload links. Driver tests cover old demo flags having no approval control, SUBMITTED/DEMO not unlocking access, refresh/error recovery and server-confirmed approval.
- Admin Chromium tests cover queue scope/pagination/error recovery, approval blockers and document links, reasoned rejection, exact uncertain retries without persisted reasons, stale-revision reload and serious/critical accessibility checks. These browser tests use controlled API interception; the separate connected tests exercise the real API/database/storage.

## Recorded checks

| Check                                                | Result                                                                                                                                           |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| API unit suite                                       | 342 passed across 61 files; final readiness-policy changes also passed the focused 13-case fit/pool suite                                        |
| Canonical connected entity/manual-review regressions | 5 passed across 4 files; real loopback HTTP, runtime RLS, private Storage and rollback rehearsal                                                 |
| Fleet suite                                          | 412 passed across 65 files                                                                                                                       |
| Driver suite                                         | 323 passed across 51 suites                                                                                                                      |
| Admin Chromium                                       | Full prior 31-case suite passed; final 6 entity cases passed after confirmation-reset coverage was added (26 existing plus 6 entity cases total) |
| Typechecks                                           | All seven workspaces passed                                                                                                                      |
| Builds                                               | API, Fleet and Admin production builds passed locally                                                                                            |
| Lint                                                 | Fleet/Admin zero errors; Driver zero errors with 196 pre-existing warnings                                                                       |
| Contracts/docs                                       | OpenAPI integration, generated types and all 251 Markdown documents passed                                                                       |
| Secrets                                              | Staged Gitleaks scan passed; commit scan repeated before merge                                                                                   |

The long legacy journey script was updated to use an existing independent Admin session and fail before fixture creation when it is absent. It was not run end to end in this pass. These targeted checks do not establish hosted, real-device, mailbox or official-document acceptance.

## Rohan acceptance

Use matching merged API/Admin/Fleet/Driver revisions and installed migrations. Sign in with an approved existing Admin; do not add staff or alter the fixed roster.

1. Submit controlled Driver evidence and all four Vehicle documents. Confirm Fleet and Driver show **Pending Admin Verification** with no demo/skip/self-review control, including an old build flag set true.
2. As an ordinary Fleet/Driver/unrelated account, confirm Admin routes and decisions are denied. As the submitting Admin, confirm own evidence cannot be approved. Use a different authorized Admin for the decision.
3. Inspect each private document and record a current manual review. Confirm a missing/rejected/expired required document or missing stored object prevents entity approval.
4. Record an explicit reason and approve. Refresh Fleet and Driver; confirm only the matching Driver/Vehicle gains approved status. Confirm Driver routes restore from the server without local overrides.
5. Replace evidence or change critical identity data. Confirm approval is reset and the old Admin page cannot submit its stale revision. With two Admin tabs deciding the same revision, only one decision may succeed.
6. Reject with a reason, verify the status and audit, then test network interruption/exact retry without duplicate audit or cross-entity data. Verify actual assignment, pickup and departure document/e-way gates on the controlled trip under the intended release settings.

Hosted verification is deferred to **13 December 2026** because of the Vercel account gate. Installed Android, real signed-in staff acceptance and government authenticity are not established by local automation. The implementation original remains In Progress pending Lakshay's explicit Done approval; independent QA belongs to Rohan.
