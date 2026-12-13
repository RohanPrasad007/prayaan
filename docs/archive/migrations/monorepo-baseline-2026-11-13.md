# Monorepo migration baseline — 2026-11-13

> Historical record — current status: [VT status](../../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

This report records the repository state before introducing a root workspace. Commands were run on Windows with npm 11.17.0 and Node 24.11.1 unless noted. It is an inventory, not a declaration that every existing test passes.

## Repository and tooling

| Area | Baseline |
| --- | --- |
| Apps | `backend/apps/api` (Express API), `fleet-own` (Next), `ecommernce` (Next), `driver-app` (Expo) |
| Workspace | `backend/package.json` is the only npm workspace manifest; no root `package.json` |
| Lockfiles | Four `package-lock.json` files plus `ecommernce/pnpm-lock.yaml` |
| CI | Root fleet workflow passes on merged PR #2; backend workflow is under `backend/.github/workflows` and therefore does not run as a repository workflow; vendor and driver have no root check |
| Root runtime | No root `.nvmrc`; fleet requests Node 26, API accepts Node 24+, and Expo compatibility needs validation under the selected root runtime |

## Clean install and checks

| App | Install | Typecheck | Tests | Build / other |
| --- | --- | --- | --- | --- |
| API | `npm ci` passed | `npm run typecheck` passed | `npm test`: 20 files passed, 7 failed; 64 tests passed, 12 failed, 33 skipped on the first run. Some failing files use live database pools, such as `push-worker-db.test.ts`. A second run stalled and was stopped; classify all failures before making the full suite a PR gate. | `npm run build` passed |
| Fleet owner | Clean CI install passed on merged PR #2 | Passed with Node 26 | 371 tests passed in PR #2 CI | Next production build passed in PR #2 CI |
| Vendor web | `npm ci` passed, with warnings from pnpm-only settings in `.npmrc` | `npm run type-check` passed | No test script | `npm run build` and `npm run lint` passed. `next lint` is deprecated and build reports a nonblocking `<img>` warning. |
| Driver | `npm ci` passed | Fails: `scripts/test-auth-kyc.ts` uses Node `module` without Node types | `npm test`: 110/110 local checks passed | `expo-doctor` reports 11 Expo SDK package versions behind its expected versions; no native build was run |

The API full-suite failure and the driver typecheck/Expo diagnosis are pre-existing baseline issues. Root workspace work must not silently classify these as migration regressions or ignore them in the final gates.

## Path and contract assumptions to preserve

- `backend/scripts/generate-openapi.mjs` reads `backend/apps/api/src/routes`, `backend/FRONTEND_ENDPOINT_REFERENCE.md`, and writes `backend/docs/api/openapi.yaml` using backend-relative paths.
- `backend/scripts/copy-openapi.mjs` copies the contract and font assets into `backend/apps/api/dist` using backend-relative paths.
- `backend/apps/api/src/config.ts` loads dotenv from multiple paths relative to its source directory. Moving the API or backend `.env` without adjusting this lookup can change configuration resolution.
- `driver-app/metro.config.js` uses `expo/metro-config` and NativeWind. It does not hard-code monorepo `node_modules` paths, which should make the root workspace transition simpler.
- The API contract currently combines route scanning and documented metadata; its request and response schemas need verification before client code generation becomes authoritative.

## Environment and deployment inventory

Tracked `.env.example` files exist for the API, driver, fleet, and vendor. Local `.env` values are ignored by Git and were not copied into this report. API URL and mode variable names differ across clients; the implementation plan calls for a name/scope/owner matrix before standardizing them.

Actual hosting project settings, deployment root directories, environment scopes, and secret owners are not stored in this repository. They must be recorded from the deployment platforms before any app folder is moved or production setting is changed. No deployment cutover is part of the root workspace phase.

## Immediate next slice

Introduce a root npm workspace while leaving all app directories and deployments in place. Fix the driver typecheck prerequisite in a focused commit. Keep Expo SDK alignment and API database test setup as explicit follow-up gates; do not combine them with app moves.
