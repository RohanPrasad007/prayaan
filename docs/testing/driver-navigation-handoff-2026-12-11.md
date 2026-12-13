# Driver navigation handoff — 11 December 2026

Later on 11 December the [Active Trip cleanup](driver-active-actions-2026-12-11.md)
removed the duplicate Navigation Handoff Sheet shortcut with Corridor Screens.
HANDOFF SHEET and NAVIGATE (MAPS) remain guarded. The two-entry observations below
describe the original dated revision, not the current shortcut inventory.

Implementation card: https://trello.com/c/QNJOsfTT. The scope is the missing route parameter on two existing Active Trip entries; no API, database or external-map routing policy changes are required.

Both **HANDOFF SHEET →** and **Navigation Handoff Sheet** now use the existing guarded navigation handler, which passes `trip.tripId`. **NAVIGATE (MAPS)** already uses that handler. The target screen still reloads the authorized trip, resolves its current pooled stop/version, revalidates on launch and rejects missing/invalid coordinates or account changes. It does not fall back to a city centre or mutate the trip on external-map launch. See [the navigation contract](../apps/driver/road-navigation.md).

Local React Native Testing Library/Jest checks passed **11 tests across two suites** (`activeTripScreen.native.test.tsx`, `navigationScreen.native.test.tsx`). The two added integration cases press each actual entry, use its captured router parameters to mount the real navigation screen, verify **Current-stop navigation**/the current DROP with no missing-trip error, and launch the controlled booked coordinates through mocked Linking. Existing cases retain pickup/current-stop, changed-version deliberate relaunch, missing-pin rejection, account-change rejection and delivery-action regression coverage. The async component unmount is awaited; the passing run has no overlapping-act warnings.

Driver typecheck passed. Driver lint passed with **zero errors and 197 existing warnings**; documentation links passed for **214 Markdown files**. The repository uses Expo `~58.1.2`; implementation followed the [SDK 58 reference](https://docs.expo.dev/versions/v58.0.0/) and [Expo Router navigation/params documentation](https://docs.expo.dev/router/basics/navigation/). No packages were installed or native project directories changed.

This is controlled component acceptance, not an installed Android/Google Maps or hosted test. Rohan's independent QA must use a matching APK/JS and API revision plus an authorized active assignment with real booked gate coordinates; press both entries and the existing Maps action, verify the same trip/current stop, and capture route/assignment revision and sanitized evidence. Preserve the online refresh/account isolation checks. Canonical DB rollout drift is tracked separately in [the migration incident](../operations/migration-gap-2026-12-11.md); do not describe a schema-blocked trip load as successful navigation acceptance. Hosted Vercel verification remains deferred to 13 December.
