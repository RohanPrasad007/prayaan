# VT verification audit follow-up — 6 December 2026

> Historical record — current status: [VT status](../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

## Scope

This follows the [earlier 6 December audit](verification-audit-2026-12-06.md). It covers `main` at `c94bfd7`, including Rohan's Vendor PR #270 and the email/Driver Help and freight-guard PRs #274–#275. Checks below ran locally unless explicitly described as connected. This record does not approve a hosted release.

## Changes reviewed and fixed

- PR #270 merged the Vendor redesign and connected API cleanup. Its Vendor typecheck, 178 tests, lint and production build passed before merge. Vercel reported a team-access failure for the PR author; this did not verify a hosted build.
- OTP emails now use configurable `EMAIL_PRODUCT_NAME` (default `VT`) and reject line breaks in that setting. Driver Help no longer promises unsupported incident response timing or universal offline behavior.
- Trip creation and consignment attachment now require accepted, current freight quotes for every active consignment. Migration `20261206010200_require_freight_before_trip.sql` was applied to the configured VT Supabase project `aqziacloliklfqxvtzjj`. A read-only connected check confirmed fleet access to the function, false before quote acceptance, true after acceptance, and false for an unrelated actor. The new write-path race test still needs an isolated database run.
- Follow-up source review found nine unreachable Vendor source files, an onboarding claim that email OTP verified identity, a self-dispatch timeline claim of live tracking, and fabricated default trust-badge labels. The follow-up PR removes the files and corrects those claims. These fixes passed the Vendor suite, typecheck, lint and build.

## Verification on `main` at `c94bfd7`

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass, six workspaces |
| `npm run test` | Pass, 611 deterministic tests: DB target 4, shared UI 3, API 84, Driver 56, Fleet 284, Vendor 180 |
| `npm run lint` | Pass, zero errors; 195 Driver warnings |
| `npm run build` | Pass, including API, Fleet and Vendor builds |
| `npm run test:e2e:web` | Pass, 21 local browser tests with controlled API responses |
| `npm run doctor:driver` | Pass, 20/20 Expo checks |
| `npm run env:check`, `deps:check`, `docs:check`, `openapi:check`, `db:target:check` | Pass; 157 Markdown files, 212 API operations, 87 typed request bodies, 204 typed responses |
| `npm run secrets:check` | Pass, Gitleaks scanned 465 commits without a reported leak |
| `npm audit --omit=dev` | 20 moderate advisories, zero high or critical |
| `npm run knip -- --reporter json` | After follow-up cleanup: zero unused files, 109 unused exports, 53 duplicate exports, zero unlisted or unresolved dependencies |

The follow-up Vendor changes were additionally checked with 181 Vendor tests, Vendor typecheck, lint and production build. The root suite above predates those small follow-up edits; the focused Vendor checks cover their owning workspace.

## Remaining acceptance and maintenance work

1. Run migration replay and the database race suite on an isolated PostgreSQL/PostGIS database. This machine has no local Docker, `psql` or WSL target. Do not run destructive replay against the shared VT database.
2. Confirm exact hosted revisions and signed-in API, Fleet and Vendor journeys. The 21 local browser tests use controlled responses. Vercel preview checks were rate-limited for the follow-up PRs, so they are not hosted acceptance evidence.
3. Run Android Maestro and physical-device camera, GPS, background, offline replay and push flows. `adb devices` found no attached Android device during this audit.
4. Review the 20 moderate dependency advisories for compatible upgrades and the 195 Driver lint warnings. Triage Knip's 109 unused and 53 duplicate exports before removal because public entry points and generated UI exports may be intentional.
5. Reconcile the `staging` deployment branch with `main` and verify its deployed revision. At this audit `origin/staging...origin/main` showed 110 commits only on staging and 25 only on main. GitHub Actions checks remain disabled under the account budget policy; local checks are the available automated evidence.

The [release checklist](../team/release-checklist.md) stays open until the connected, device and operational checks have evidence.
