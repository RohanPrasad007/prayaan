# Verification audit — 2 December 2026

> Historical record — current status: [VT status](../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

This audit covers the `test/full-audit-2026-12-02` revision of VT, based on
`main` commit `a434de8`. It records local evidence and the remaining release
gates. It is not a claim that the current clients completed a connected or
physical-device journey.

## Checks completed

| Check                                         | Result                                                                                                                                                                                     |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Clean dependency install and managed versions | `npm ci`, `npm ls jest terser --depth=1`, and `npm run deps:check` passed                                                                                                                  |
| Source and contract                           | Root `typecheck`, `lint`, `env:check`, `docs:check`, and `openapi:check` passed; OpenAPI has 205 operations                                                                                |
| Deterministic tests                           | Root `npm test` passed: API 39, driver legacy 121 and native components 8, fleet 428 (then 430/430 in the final fleet rerun), vendor 120; shared UI and database-target guard also passed  |
| Fleet regression                              | After the root run, two added subscription regressions passed in the focused subscription suite (9/9)                                                                                      |
| Production builds                             | API, fleet Next.js, and vendor Next.js builds passed                                                                                                                                       |
| Browser                                       | `npm run test:e2e:web` passed all three controlled local fleet tests: sign-in/read/create, accessibility, and visual baseline                                                              |
| Driver tooling                                | Expo Doctor passed 20/20 checks; the Expo web export passed                                                                                                                                |
| VT database                                   | `db:target:check` selected `vt-staging` (`aqziacloliklfqxvtzjj`) in `tester` under `akshaytester5280@gmail.com`; `test:api:db` passed 13 selected integration tests on that guarded target |

The database tests create labelled synthetic rows. Some tests clean them up;
the email authentication test does not. They do not replace a disposable full
migration replay or a production-like browser run.

## Issues fixed during this audit

1. The fleet vehicle detail page presented a fabricated AI/VAHAN result and
   could show a verified document after its API review failed. The page now
   offers an explicit demo review and changes status only after a successful
   response. A failed connected review has a regression test.
2. The fleet upload page automatically certified a newly uploaded document
   after a timer. Upload now leaves it awaiting review. A separate, visible
   local-demo review action is available and tested.
3. Fleet subscription screens implied real payment, tax invoicing, registry
   checks, and per-driver billing. They now disclose the simulated transaction
   and the ₹899 per-business demo plan.
4. Several fleet screens used a fixed 30 November 2026 plan-expiry fallback.
   They now use the recorded date or show that the date is unavailable. The
   local seed has a rolling 30-day validity, and cached active subscriptions
   past their end date are treated as expired. A regression test covers this.
5. Fleet route loader effects triggered nine React hook dependency warnings.
   Stable callback dependencies removed those warnings. A targeted `terser`
   lockfile update cleared one moderate advisory without changing package
   majors.
6. A driver legacy test failed after the earlier documentation rewrite removed
   state-machine and API-mapping details. The integration agreement now
   restores those substantive details; the complete driver suite passes.
7. Local demo checkout could attach a plan to a driver in the seed workspace
   while leaving the selected workspace locked. The local repository now
   selects and activates the current workspace plan; a second-workspace
   regression test covers isolation.

## Findings still open

- **Connected journeys:** The checked-in Playwright tests use local mode. No
  signed-in, current-revision vendor/fleet/driver journey against the guarded
  VT API was completed in this audit. The Vercel checks did not deploy this
  revision because the account build rate limit was reached.
- **Android:** No device was attached (`adb devices` was empty) and Maestro was
  unavailable on `PATH`. The Expo export and component tests do not prove
  camera, GPS, push, background work, or offline recovery on Android.
- **Database replay and operations:** Docker and `psql` were unavailable, so
  full fresh migration replay, backup/restore, worker delivery, and deployment
  revision checks were not completed here. The selected DB tests passed.
- **Dependencies:** `npm audit` reports 20 moderate advisories, zero high or
  critical. The remaining chain is primarily Expo fingerprint/minimatch and
  Jest/glob. The suggested Expo fix is a major downgrade; a targeted Jest
  downgrade caused an invalid duplicate tree and was reverted. Upgrade when
  compatible upstream releases are available and verify native builds.
- **Dead-code inventory:** `npm run knip` reports 33 unused files, one
  CLI-only dev dependency, two app-config package references, 128 unused
  exports, 59 duplicate exports, and four configuration hints. Many findings
  are route exports, generated code, and CLI/static-analysis false positives.
  Review individual entries before deletion.
- **Tooling and CI:** Gitleaks was unavailable during the initial audit. It was
  subsequently installed and scanned 263 commits with no leaks. A GitHub
  Actions rerun remained queued after the account setting changed; `main`
  currently requires zero status checks. Restore the seven documented checks
  only after a real workflow run completes. A local pass is not a CI pass.
- **Hosted previews:** PR #151's API and fleet Vercel checks reported the
  account build rate limit, with a 24-hour retry message. This is a hosted
  verification gap, not a local build failure. Recheck every preview after the
  limit resets and before using a deployment as release evidence.

The [testing matrix](../testing/README.md),
[device record](driver-device-testing.md), and
[release checklist](../team/release-checklist.md) define the follow-up runs.

## Follow-up on 2 December 2026

- The built local API returned HTTP 200 for `/health`, `/ready`, and
  `/openapi.json` against the guarded VT target. Unauthenticated `/api/v1/me`
  returned the expected HTTP 401. The API was stopped after the read-only
  probes.
- Gitleaks 8.30.1 scanned 263 reachable commits and found no leaks.
- Knip configuration hints were removed, and nine unreferenced Expo template
  files were deleted. Its unused-file count fell from 33 to 24; the other
  categories remain diagnostic. See the [Knip inventory](../development/knip.md).
- Expo Doctor found three new SDK patch mismatches. Updating `expo`,
  `expo-location`, and `expo-router` to the expected patch versions restored
  its 20/20 result; driver typecheck and web export passed afterward.

## Follow-up audit on 3 December 2026

The follow-up started from `main` commit `04a7206` on branch
`audit/full-project-2026-12-02-round2`. Checks were repeated against the
current checkout, not inferred from the earlier audit.

### Defects corrected

1. Connected driver KYC previously treated failed upload intents, signed
   uploads, completion calls, submission, and demo approval as local success.
   The adapter now requires the real image size, a successful binary upload,
   `READY` asset confirmation, and server-confirmed state transitions. The
   screen submits only real returned asset IDs and reports failures.
2. The KYC screen encouraged real Aadhaar and licence uploads even though the
   backend implements a simulated test flow. It now asks for synthetic images,
   labels `DEMO` access as unverified, and does not claim statutory verification.
   The demo timer is explicit in connected builds; `vt-test` opts in.
3. The driver KYC screen offered a dashboard button to pending drivers. The
   button is restricted to approved status, and the tab layout redirects
   pending or unauthenticated navigation.
4. The API rejected a valid newer driver login because it compared the old
   session's binding time with the new session's creation time. It now compares
   Better Auth session creation times through the dedicated auth connection.
   The database-backed test passed after the change and still checks that the
   old session receives HTTP 403.
5. Connected driver trip events returned a successful empty array on read
   failure, and the shipment adapter hid assignment and per-trip failures
   behind empty or partial lists. Both now return explicit errors. Focused
   native tests cover these failures.

### Verification

| Check                    | Result                                                                                                                                                                                                                                                                              |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Root deterministic suite | Passed after the follow-up edits: API unit, shared UI, database-target guard, driver 121 legacy and 16 native tests, fleet 430 tests, and vendor 120 tests. Root typecheck and lint passed in this audit.                                                                           |
| Driver after fixes       | Typecheck, 121 legacy criteria, 16 native component/repository tests, and web export passed. Five focused KYC and three focused read-failure tests passed after their final edits.                                                                                                  |
| API session              | API typecheck and the database-backed email/session integration test passed after the session fix. The full database suite initially passed 12/13 and exposed the session defect; it was not repeated as a whole because immediate OTP retests hit the shared 60-second rate limit. |
| Builds and web           | Root build passed; controlled local fleet Playwright suite passed 3/3.                                                                                                                                                                                                              |
| Contracts and docs       | OpenAPI check passed with 205 operations; docs, environment template, and managed-dependency checks passed. Database target guard confirmed `aqziacloliklfqxvtzjj` in `tester`.                                                                                                     |
| Hosted previews          | Vercel API, fleet, and vendor previews from commit `02f8cd1` reached READY. Protected fleet `/login` and vendor `/` returned HTTP 200. API `/health` and `/ready` returned HTTP 200, while unauthenticated `/api/v1/me` returned the expected HTTP 401.                             |

### Remaining limits

- Browser E2E remains local fleet mode; no signed-in current-revision journey
  across hosted vendor, fleet, API, and Android was run here. The read-only
  hosted preview probes above do not establish that journey. The Android
  camera/upload flow still needs a current build on a device.
- The full 13-test database suite should be rerun after the OTP rate-limit
  window clears in CI or an isolated test database. Its six other files and
  12 tests passed in the first run; the repaired email/session file passed
  alone afterward.
- The email authentication integration test leaves labelled synthetic users,
  businesses, offers, and driver records in the shared VT database. It needs
  an isolated database or a reviewed dependency-aware cleanup before frequent
  reruns. Do not assume the current database suite is side-effect free.
- `npm audit` still reports 20 moderate advisories and no high/critical ones.
  Knip still reports a noisy dead-code inventory; route/generated exports need
  manual classification before deletion.
- Gitleaks was unavailable on `PATH` in this shell. The previous follow-up
  scan found no leaks in 263 commits; this audit did not repeat the scan.
- Main's required GitHub checks and hosted preview runs still need a
  successful Actions run and deployment verification. A local pass is not a
  release sign-off.
