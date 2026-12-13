# Unfinished dispatch verification —12December2026

[Implementation task](https://trello.com/c/N8FXi27U). [Architecture and contract](../architecture/unfinished-dispatch-recovery.md).

## Controlled evidence

API unit tests cover saved timestamp precision, bounded query count, fresh versus missing claimed state, foreign Fleet, ambiguity, advanced/terminal state and strict schedule inputs. Fleet repository tests cover exact partial-plan recovery without creation, cargo/gate/vehicle/schedule guards, unknown route-save outcome and assignment failure. Browser fixtures use a controlled signed-in account response and Asia/Kolkata timezone; these are not actual participant credentials.

The connected HTTP/RLS fixture targets only `vt-staging` in `tester`, account `akshaytester5280@gmail.com`, project `aqziacloliklfqxvtzjj`. It creates synthetic UUID-scoped rows, checks selected-owner recovery, rejects a separate actor, saves a deliberate schedule change, checks stale/idempotent writes and one audit event, then rejects schedule changes after road save and continues existing long-route/pooling/handovers. Cleanup targets its own rows. Provider routes remain deterministic fixtures; no live routing switch or quota reset is used.

The originally reported request/trip is not mutated to make a retry pass. No hosted or Android acceptance is inferred from these tests. There is no new migration or environment variable.

## Commands

```powershell
node scripts/check-db-target.mjs
npm run test:api:unit
npm exec --workspace=@vt/api -- vitest run src/active-pooling-http-db.test.ts src/dispatch-recovery.test.ts --maxWorkers=1 --no-file-parallelism
npm run test --workspace=@vt/fleet-owner
npm run typecheck --workspace=@vt/fleet-owner
npm run lint --workspace=@vt/fleet-owner
npx playwright test --config=tests/e2e/web/playwright.config.ts fleet-dispatch-review.spec.ts
npm run openapi:check
npm run docs:check
```

## Results

| Check                                   | Result                                                                                                                                                                                           |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Canonical API unit suite                | 450 tests / 82 files passed                                                                                                                                                                      |
| Connected canonical HTTP/RLS journey    | Passed, including targeted recovery, separate-actor denial, explicit schedule save, idempotent replay, stale write, exactly one audit event, post-route rejection and existing pooling/handovers |
| Full Fleet suite                        | 510 tests / 77 files passed                                                                                                                                                                      |
| Production-build Chromium journey       | Six passed: new consent/defaults, routing failure/retry, saved-window reopen with later clock, explicit edit/save/reload, assigned-state navigation and resolution failure/retry                 |
| TypeScript                              | API, Fleet and shared contract passed                                                                                                                                                            |
| Fleet ESLint                            | Passed                                                                                                                                                                                           |
| API/Fleet builds                        | Passed                                                                                                                                                                                           |
| OpenAPI/generated contract              | Passed,335operations,148typed request bodies,323typed responses                                                                                                                                  |
| Docs/dependencies/environment templates | Passed;310Markdown files; no new variable/package                                                                                                                                                |

Early fixture runs failed because a post-route test used a nonexistent response `version` instead of `routeVersion`, and the browser expectation treated09:01Z as a local input rather than14:31IST. Those fixtures were corrected; production time conversion was retained. The early connected run also reported an unexpected connection close. The final inspected connected run passed without unhandled errors and includes the idempotency/audit assertions; no failing run is counted as acceptance.

[Rohan's assigned QA card](https://trello.com/c/pO9hOx1p) remains Review/incomplete. Real participant dispatch and hosted acceptance are separate. Vercel activation remains the13December gate. No original participant request/trip was modified.
