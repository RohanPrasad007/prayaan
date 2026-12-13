# VT codebase and Trello audit — 6 December 2026

> Historical record — current status: [VT status](../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

## Snapshot

Audited `main` at `7bcb8a1` and the full VT Project Delivery Trello board. Local `main` matched `origin/main`; `origin/staging` had the same file tree. GitHub had no open PRs. The working tree was clean before checks and after restoring Next.js's generated formatting change. This is a local code and board audit, not a release approval.

## Code verification

| Check                                                            | Result                                                                                                                |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `npm run test`                                                   | Pass: 612 tests (DB target 4, shared UI 3, API 84, Driver 56, Fleet 284, Vendor 181)                                  |
| `npm run typecheck`                                              | Pass, all six workspaces                                                                                              |
| `npm run lint`                                                   | Pass, zero errors; 195 Driver warnings, mainly dynamic `require()` imports                                            |
| `npm run build`                                                  | Pass, including API and both Next.js production builds                                                                |
| `npm run test:e2e:web`                                           | Pass, 21 local Playwright checks with controlled API responses                                                        |
| `npm run doctor:driver`                                          | Pass, 20/20 Expo checks                                                                                               |
| `npm run env:check`, `deps:check`, `docs:check`, `openapi:check` | Pass; 158 Markdown files and 212 API operations checked                                                               |
| `npm run db:target:check`                                        | Pass; configured Supabase project is `aqziacloliklfqxvtzjj` (`vt-staging` in `tester`)                                |
| `npm run secrets:check`                                          | Pass; Gitleaks scanned 469 commits without a reported leak                                                            |
| `npm audit --omit=dev`                                           | 20 moderate advisories; zero high or critical                                                                         |
| `npm run knip -- --reporter json`                                | Zero unused files, unlisted dependencies or unresolved imports; 109 unused and 53 duplicate exports remain for triage |

The root test command does not run database integration, Android UI automation or a signed-in hosted journey. The browser suite starts local web servers and supplies controlled API responses.

## Findings and risk order

1. **Current hosted revision is unverified.** All three Vercel statuses on staging commit `3c76c06` report “Deployment rate limited — retry in 24 hours.” A same-tree branch does not prove that API, Fleet and Vendor hosts run this code. Verify the deployed commit and signed-in journeys after the limit clears.
2. **Database write-path and migration replay lack isolated evidence.** The freight guard's read-only connected check is recorded in the [6 December follow-up](verification-audit-2026-12-06-followup.md), but the race test and full DB suite need a disposable PostgreSQL/PostGIS target. This machine has no Docker or `psql`; do not replay migrations against the shared VT project.
3. **Android device acceptance is open.** `adb devices` showed no device, and Maestro was not installed on this machine. Expo Doctor and unit tests do not verify connected trip, incident photo, location, SOS, push, background or offline replay on a device.
4. **Live financial and statutory flows remain product decisions.** Subscription and advance records are explicitly simulated; Driver Help still uses `MockLocalHelpRepository`; official e-way and credential verification have no approved live integration. Keep the separate [payment](https://trello.com/c/3Ryejz4K) and [verification](https://trello.com/c/HAXZjoTY) decisions open and avoid claims of real payment, tax or identity verification.
5. **Maintenance debt is measurable.** Review the 20 moderate Expo/Jest and glob/minimatch dependency advisories against compatible versions. Triage 195 Driver lint warnings and Knip's 109 unused / 53 duplicate exports by actual public entry points before removal. Fleet and Driver idempotency-key helpers use `Math.random()`; replace with cryptographic UUID generation where supported and preserve keys across retries. This is a hardening item, not evidence of a known collision.
6. **Hosted checks are unavailable under the current budget.** All nine GitHub Actions workflows are manually disabled, and `main` requires no status checks. Local checks and PR review are the available gates; the branch rule does not independently enforce them.

## Trello board audit

The complete nonarchived board has 95 cards: **9 Intake, 7 Ready, 19 Review, 7 Blocked, 53 Done**. Another 16 cards are archived. All 42 active cards have an assignee; all 53 Done cards are marked complete. No active cards have due dates, so the board does not express a delivery schedule. Priority appears in some titles, not a consistent label or custom field; do not infer an ordering among the other cards.

During this audit, the three recently assigned Vendor cards received their missing `Owner: Shivendra` label. The [commercial-offer popup card](https://trello.com/c/OKpshnZT) was assigned and scoped from its screenshot, then source review showed PR #270 had already replaced the native popup with an in-app `ConfirmationDialog`. A Vendor test covers failed connected acceptance without falsely locking the deal. The card was moved to Done and marked complete, with hosted acceptance left on the separate [Vendor journey card](https://trello.com/c/gG8ct9O6). The [immediate advance card](https://trello.com/c/cwZZwEGQ) in Done was also marked complete to match its list.

The 19 Review cards mix merged implementation with unfinished acceptance, especially [Fleet workspace QA](https://trello.com/c/wimdNqFQ), [Driver location replay](https://trello.com/c/NlKDEdkX), [Vendor cart isolation](https://trello.com/c/gN5a11EU), and [CI restoration design](https://trello.com/c/8YJfjrvu). Keep them open until their card-specific evidence is supplied; a merged PR alone does not close device, hosted or operational acceptance. Seven Blocked cards cover external integration and connected-journey gaps. The 16 archived cards include broad release gates; they were not treated as completed work.

## Next evidence needed

1. Obtain a current Vercel deployment for the same revision and run authenticated Fleet/Vendor/API journeys with separate businesses and accounts.
2. Run the DB suite and freight write-race test on isolated PostgreSQL/PostGIS, then rehearse backup/restore on disposable data.
3. Build/install a same-revision Android APK and complete the [device matrix](../testing/android-e2e.md), with Rohan supplying physical-device evidence.
4. Have owners close each Review/Blocked card only against its explicit acceptance evidence. Add dates when the team agrees on a schedule.

The [release checklist](../team/release-checklist.md) remains the launch gate.
