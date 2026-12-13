# VT full-project audit — 3 December 2026

> Historical record — current status: [VT status](../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

This audit covers the VT monorepo at `main` commit `746c5d0` plus the fixes on `codex/full-audit-2026-12-03`. The only database target used was `vt-staging` in the `tester` organization (`aqziacloliklfqxvtzjj`). Tests against it create synthetic records; they are not a substitute for a disposable database. Hosted checks were read-only.

## Verified checks

| Area | Result | Evidence |
| --- | --- | --- |
| Workspace tests | Passed | `npm test`: DB target guard, UI, API unit, driver legacy and component, fleet, and vendor tests. |
| Type safety | Passed after contract fix | `npm run typecheck` across all six workspaces. |
| Builds | Passed | `npm run build:api`, `build:fleet`, `build:vendor`, and driver `export:web`. |
| Code and documentation | Passed | `npm run lint` (one existing vendor image warning), `docs:check` (146 Markdown files), `env:check`, `deps:check`, `openapi:check`, `git diff --check`. |
| Fleet browser | Passed | Three local Playwright checks: auth guard, sign-in visual baseline, and automated WCAG A/AA scan of sign-in. |
| Android project configuration | Passed | Expo Doctor 20/20. Android device journey was not run: `adb devices` showed no attached device and Maestro CLI was absent. |
| Guarded database integration | Passed after timeout fix | `npm run test:api:db`: seven files, 13 tests passed against the checked VT target in 40 seconds. The first run had timed out in email-auth setup at 30 seconds; its hook now allows 60 seconds. |
| Connected transaction suite | Passed after fixes | `src/race.test.ts`: 33/33 cases passed against `vt-staging` in 457 seconds. The suite creates synthetic records and is not in the default test command. |
| Database and integrations | Verified selectively | `db:target:check` passed. `integrations:check` found the latest migration applied, PostGIS/trigram available, scheduled Supabase cron ready, and Storage and email OTP configured locally. Other providers reported pending from local settings; this does not establish their hosted state. |
| Hosted anonymous probes | Passed | API `/health` 200, `/ready` 200, `/api/v1/me` 401. Fleet and vendor sign-in previews returned authentication redirects. Signed-in hosted journeys were not run. |
| Secrets and dependencies | Mixed | Gitleaks scanned 284 commits without a finding. `npm audit --omit=dev` reported 20 moderate, zero high or critical findings, largely in Expo/Jest transitive dependencies. `knip` still reports unused files and exports and needs a curated review. |

## Defects fixed during this audit

1. The OpenAPI generator missed `response` and `.status(201)` separated by whitespace. Six generated success responses were incorrectly documented as HTTP 200, breaking all three client typechecks. The generator now recognizes that syntax; generated OpenAPI and TypeScript contract are synchronized, and the contract checker guards the order payment response.
2. Invited fleets could read orders but could not submit carrier quotes. The quote route used `SELECT ... FOR UPDATE` on `app.orders`; PostgreSQL requires update permission for that lock, while the carrier intentionally has read access only. New forward migrations add a narrowly scoped, actor-checked security-definer lock function, and the route calls it inside the quote transaction. The connected carrier quote and buyer reapproval case passed after applying the migrations to the intended VT database.
3. The driver web export failed because Metro did not recognize the SQLite WASM asset. Metro now includes `wasm`, and the Vercel static configuration sets the COEP and COOP headers required by SQLite on web. `expo export --platform web` passes.
4. The long transaction suite exposed five failing cases after its fixture setup was restored. Three repeatedly created OTP users until Better Auth's phone-specific rate limit rejected them; a test-only endpoint override preserves the production limit. The cancellation fixture now provides the required delivery city. The mid-trip replacement fixture now activates a separate driver rather than double-booking a driver with another active reservation. The five affected assertions passed in a focused rerun. A reconnecting owner fixture pool replaces one long-lived client that produced an unhandled idle disconnect.

## Remaining limits and risks

- The transaction/concurrency suite (`apps/api/src/race.test.ts`) is not included in `npm test` or CI database checks. Its shared fixture setup was broken by the carrier quote bug. After the fixes, all 33 cases pass. Do not add this suite to shared staging CI without isolating or cleaning its synthetic records.
- Local API `.env` enables simulated verification, e-way bills, and demo KYC. This is consistent with the project's current product limitations, but a local green test does not prove real identity, document, e-way, or payment service behavior. The local web and driver env files select connected API mode.
- Supabase advisor warnings remain: nine RLS initialization-plan findings, seven multiple-permissive-policy findings, an intentional authenticated realtime security-definer bridge, and two extensions in `public`. Review query plans before changing RLS policies; the realtime bridge is required by the private topic policy.
- The browser suite covers only fleet sign-in and session guard. Vendor signed-in purchase/sale, fleet quote management, Android camera/location/notifications/offline replay, and cross-app hosted order-to-delivery remain unverified from this machine.
- GitHub `main` branch protection currently has zero required status checks. Restore the workspace, backend, database, driver, fleet, vendor, and documentation checks once Actions billing can run them reliably.
- Provider health from `integrations:check` is configuration-level evidence, not a live request to every provider. Local pending statuses include Turnstile, routing, market reference, Expo Push, Sentry, Redis, PostHog, and Realtime.

## Follow-up test infrastructure

Create a disposable database target for the transaction suite and end-to-end account journeys, including deterministic fixture cleanup. Add a connected vendor browser journey and a connected fleet quote journey to Playwright. Run the Android Maestro flow on an attached development build and verify notification, camera, and offline replay on device. Keep the current smoke probes separate from proof of signed-in production behavior.
