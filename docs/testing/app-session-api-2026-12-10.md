# App-scoped session API check — 10 December 2026

**Subsequent client implementation — 11 December:** Vendor, Fleet and Driver now use scoped paths/headers and isolated credential handling. The legacy-client statements below are historical. Real simultaneous browser/native acceptance remains open; see the [current identity contract](../architecture/app-identity-context.md).

> Historical record — current status: [VT status](../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

## Revision and target

[PR #432](https://github.com/LaKsHaY5280/vt/pull/432) merged to `main` as
`df6044c`. The database-target guard verified Supabase project
`aqziacloliklfqxvtzjj` (`vt-staging` in `tester`), and migration
`20261210016400_app_scoped_auth_session.sql` was applied there. The API code
and database migration are merged; the three clients are still on the legacy
auth path. No hosted deployment or native binary was verified in this check.

## Executed checks

| Check                                                                                                                                                     | Result                                                            | What it establishes                                                                                                                                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npx vitest run src/app-scoped-session-http.test.ts src/email-auth.test.ts src/app-context-db.test.ts --maxWorkers=1 --no-file-parallelism` in `apps/api` | 3 files, 4 tests passed                                           | One person can hold three scoped sessions; Vendor sign-out leaves Fleet and Driver active; wrong-scope cookies, projections, business reads and Driver binding are denied; existing OTP/context paths still work. |
| `npm run typecheck --workspace=@vt/api`                                                                                                                   | Passed                                                            | API TypeScript declarations compile.                                                                                                                                                                              |
| `npm run build --workspace=@vt/api`                                                                                                                       | Passed                                                            | API output builds locally.                                                                                                                                                                                        |
| `npm run docs:check`                                                                                                                                      | Passed for 198 Markdown files before this documentation follow-up | Links and placement for the merged API documentation.                                                                                                                                                             |

The full `npm run test --workspace=@vt/api` was interrupted after a separate
catalogue assertion failed. Isolated rerun of
`b2b-catalogue-seed-db.test.ts` also failed at line 111 because the shared
database has active rows outside its exact fixture expectation. This is not an
auth regression, but the full suite cannot be reported as passing. Follow the
[API test guide](api.md) and use a disposable database for the full write-heavy
suite.

## Remaining acceptance

Vendor and Fleet Next.js proxies currently forward only legacy cookie names;
At this dated checkpoint Driver used legacy OTP paths. The [11 December Driver implementation](driver-identity-2026-12-11.md) now adopts scoped auth; Vendor/Fleet clients still need their scoped auth
path, fix proxy/native credential forwarding, send `X-VT-App` and clear only
its own private state on sign-out. Then run the same-person simultaneous
browser/native matrix in [Rohan's QA card](https://trello.com/c/cumHmAg1).
Vercel environment/deployment verification is deferred to 13 December because
the team account is blocked. The [session contract](../architecture/app-identity-context.md)
is the handoff for client implementers.
