# Full project verification — 10 December 2026

> Historical record — current status: [VT status](../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

This record covers the local `main` checkout at `cad1173` plus the fixes in the
associated verification PR. It distinguishes executable local checks from
hosted and physical acceptance. Passing a mocked browser test does not prove
that the deployed service or an installed Android binary works.

## Passed on this machine

| Surface   | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Workspace | Root `npm test` passed: DB-target guard 4, UI 3, API deterministic 224, Driver 281, Fleet 374, Vendor 243. Root typecheck passed all seven workspaces. Root lint and production build passed; Driver retained 206 warnings after the profile cleanup.                                                                                                                                                                      |
| API       | An expanded source-only Vitest run passed 319 tests in 76 files. Local built API returned HTTP 200 on `/health`, `/ready`, and `/openapi.json`. OpenAPI check passed with 307 operations.                                                                                                                                                                                                                                  |
| Web       | Controlled local Playwright journeys passed: Fleet/Vendor 21 and Admin 7. They use controlled/mocked services; authenticated hosted journeys are a separate gate.                                                                                                                                                                                                                                                          |
| Driver    | Expo Doctor passed 20/20 after SDK-compatible dependency updates. Typecheck and 281 Jest tests passed. Fresh Android Hermes export produced a bundle; web export produced 62 static routes. A free-tier EAS Android development build was submitted for commit `49f2dca`; its native result is pending.                                                                                                                    |
| Database  | The guarded pooling pilot passed 3 connected HTTP/PostgreSQL/RLS checks with fixture routing, then 3 with the live road provider. Connected RLS checks detected a missing pinned function search path; migrations 160 and 161 restored it and the focused RLS test passed 3/3. Financial/document checks passed 9 tests; a separate operational batch passed 17 of 18, exposing a brittle exact-count catalogue assertion. |
| Tooling   | Dependency, environment-template, docs (197 Markdown files), generated-contract, and Storybook production build checks passed. Gitleaks scanned 749 commits without findings.                                                                                                                                                                                                                                              |

On the emulator, the 7 December development client rendered the current Metro
bundle's sign-in screen and displayed inline validation for an invalid email.
This is an older native shell and does not replace matching-build acceptance.

## Fixes made during the pass

- Restored fixed `search_path` on three database functions that had been
  introduced or replaced without it. Added RLS regression assertions for all
  five security-sensitive function paths. Migrations 160 and 161 were applied
  to the configured VT database; Supabase's mutable-function-path warning
  cleared. The remaining advisor items concern the deliberate signed-in
  Realtime bridge and two extensions in `public`.
- Aligned Expo and React Native versions with Expo Doctor's SDK 58 checks.
- Removed a Vendor React hook lint warning and prevented two API integration
  test servers from retaining HTTP connections after their tests.
- Made weight-policy test fixture names unique and changed the catalogue test
  to require every canonical product without rejecting legitimate additional
  active products. The latter test change still requires a disposable database
  run before it can be counted as passed.
- Corrected the Driver profile session effect dependency and removed an unused
  store value. The focused Driver typecheck and all 281 Jest tests still pass.

## Open verification and operational findings

1. **Hosted acceptance is blocked.** Vercel's latest deployments do not match
   this checkout, and scheduled worker HTTP calls receive `402 Payment required
DEPLOYMENT_DISABLED`. The operator check reports a stale worker heartbeat,
   115 pending outbox entries, 37 dead-letter entries, and 113 delayed entries.
   Do not bulk-replay these real events as a test. Restore deployment availability,
   deploy an exact commit, then repeat signed-in Vendor, Fleet, Admin, API,
   storage, and worker journeys.
2. **A current Android binary is missing.** The Windows local native build fails
   during Reanimated CMake/Ninja path handling; the installed development build
   is from 7 December and does not represent this checkout. The fresh Hermes
   bundle and Jest suite do not establish device navigation, camera, GPS,
   offline recovery, push delivery, or an Android trip. A matching EAS build and
   real-device run remain required.
   Metro also logged three import cycles among local sync, API credential
   storage, and trip document packets. The sign-in smoke did not exercise their
   initialization paths; untangle and retest those modules before relying on
   offline/session cleanup behavior.
3. **General database suites need isolation.** The full API command selects
   concurrency, Storage, SMS, and write-heavy suites. An attempted run could
   not complete because test OTP delivery is not configured, and a catalogue
   test failed on an exact seed count in the shared database. Per the
   [API testing guide](api.md), rerun the complete suite only on disposable
   PostgreSQL/PostGIS with controlled SMS and Storage fixtures. The guarded
   pooling pilot is the separate allowed shared-target check.
4. **Lint and dependency debt remains.** Driver lint passes with 206 warnings;
   the production-only audit reports 24 moderate dependency advisories (no high
   or critical). Knip reports 118 unused and 53 duplicate exports; those need
   owner review before removal because some are public/generated interfaces.
5. **External acceptance remains unproven.** Local credentials do not cover
   Turnstile, PIN directory, Expo push, Sentry, Redis, PostHog, or QStash in
   this environment. Real bank settlement and official e-way bill acceptance
   have no authorized test fixtures. Do not label those workflows verified.

The [testing matrix](README.md) remains the source for repeatable commands and
the [release checklist](../team/release-checklist.md) defines the release gate.
