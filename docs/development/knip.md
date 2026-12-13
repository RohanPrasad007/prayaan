# Knip inventory

The [13 December remediation](../operations/review-remediation-2026-12-13.md)
records zero unused files, dependencies or unlisted dependencies.93 exports,
102 exported types and25 duplicates remain diagnostic. Road-map browser tests
are explicit entries. The older counts below are dated cleanup history.

Run `npm run knip` from the repository root to inspect unused files, exports,
dependencies, and missing direct dependencies. This is a diagnostic command;
its nonzero exit is expected while the existing findings are being triaged. Do
not add it as a blocking CI gate yet.

`knip.json` uses the npm workspace map. It discovers Next.js and Expo Router
entries, adds root maintenance scripts and the driver Metro config as entries,
and avoids executing Metro from the wrong directory. The generated API type
file is detected as used without an explicit exception. Gitleaks is a
separately installed CLI, so its binary is excluded from dependency findings.

The initial configured scan reported 37 unused files, 131 exports, 81 types,
6 dependencies, 3 development dependencies, and 3 missing direct dependencies.
The missing declarations are `expo-updates`, `expo-system-ui`, and
`babel-preset-expo` in the driver workspace. Confirm SDK-compatible versions
through Expo before changing its manifest. Many unused exports belong to app
screens or public package entrypoints; review actual import paths before removal.

On 2 December 2026, a follow-up scan removed nine unreferenced Expo template
files and four redundant configuration patterns. The inventory fell from 33 to
24 unused files; no configuration hints remain. The same run still reports
128 unused exports, 59 duplicate exports, one CLI-only dev dependency and two
app-config package references. These findings need individual review before
changing code or Expo dependencies.

On 4 December 2026, seven vendor shared components with no imports were
removed after an import search and Knip review: the capacity meter,
connectivity indicator, form error, page container, page header, payment
status badge, and resilience banner. The vendor typecheck, 170 tests, lint,
and production build passed. Knip's unused-file count fell from 20 to 13;
the remaining findings still need owner review before deletion.

A second import and build review removed the unused Navbar alias, three old
negotiation components, and unused vendor schema/type barrels. Vendor
typecheck, 170 tests, lint, and production build passed again. Knip now reports
six unused files, all under fleet owner; the negotiations route still builds
through its active components.

Five fleet owner barrel files had no callers and were removed. The remaining
router test shim is referenced through `vitest.config.ts`; Knip now treats it
as an entry. The unused-file category is clear. Fleet typecheck, 460 tests,
lint, and production build passed. Knip still reports dependency and export
findings, so its overall command remains diagnostic.

The driver dependency review then removed unused `expo-web-browser`, installed
the SDK-compatible `expo-system-ui` package and plugin for the app's explicit
Android light appearance, and gave `expo-doctor` a root command:
`npm run doctor:driver`. Expo Doctor passed 20/20 checks. `expo-updates` is
excluded from Knip's dependency scan because it is inferred from Expo's
default update configuration but VT has not configured Expo Update delivery.
Do not add that native module solely to silence the scan. Knip now reports no
unused files or dependency declarations; exports and duplicate exports still
need review.

For a cleanup PR, run Knip before and after the targeted change and include the
changed findings in the PR. Only turn a category into a CI gate after its
baseline reaches zero and the app owners verify that dynamic entries are
covered. Do not suppress whole workspaces to make the report shorter.
