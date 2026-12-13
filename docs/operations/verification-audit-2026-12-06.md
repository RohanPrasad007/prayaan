# VT verification audit — 6 December 2026

> Historical record — current status: [VT status](../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

## Scope and source

Audited `main` at `81defaf` after PRs #258 and #260–#266. Fetched `origin/main` and `origin/staging`: local `main` matched `origin/main`, the working tree was initially clean, and the two remote branches had identical file trees. GitHub showed no open PRs at the time of the audit. This record covers local verification and source review; it is not release approval.

## Local results

| Gate                                                                   | Result                                                                                                                    |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Root typecheck                                                         | Pass, all six workspaces                                                                                                  |
| Root deterministic tests                                               | Pass: DB target guard 4, shared UI 3, API unit 79, Driver 56, Fleet 284, Vendor 178; 604 total                            |
| Root lint                                                              | Pass with 195 Driver warnings and one Vendor warning; zero errors                                                         |
| API build                                                              | Pass                                                                                                                      |
| Fleet and Vendor production builds plus Playwright                     | Pass: 21 browser tests, including auth guards, catalogue error/retry, Fleet visual baseline and automated WCAG A/AA scans |
| Expo Doctor                                                            | Pass, 20/20 checks                                                                                                        |
| OpenAPI/contract, docs links, environment templates, dependency policy | Pass; 212 API operations, 87 typed request bodies, 204 typed responses, 152 Markdown files                                |
| Gitleaks                                                               | Pass, 449 commits scanned with no reported leaks                                                                          |
| Database target guard                                                  | Pass; configured Supabase project ref matches `aqziacloliklfqxvtzjj`                                                      |

The web suite starts local Next.js production servers with controlled API responses. It does not authenticate a real account against the hosted target. The Android Maestro flow and physical-device checks were not run in this audit.

## Findings and changes

1. The Fleet redesign imported `lucide-react` without a Fleet workspace dependency. Added the existing managed version (`1.85.0`) to Fleet and the shared version policy. This prevents a clean, independently resolved workspace install from relying on another package's transitive dependency.
2. The root Realtime check script imported `@supabase/supabase-js` without declaring it at the root. Added the existing Vendor version (`2.120.0`) as a root development dependency.
3. Knip no longer reports unlisted dependencies after those fixes, but still reports 118 unused exports and 53 duplicate exports. These require a separate review because route conventions, generated UI exports and test-only consumers can create false positives.
4. `npm audit` reports 22 moderate advisories in the full dependency tree, 20 with `--omit=dev`; no high or critical advisories. The reported paths are concentrated around Expo/Jest tooling and transitive `glob`/`minimatch`. The suggested downgrade/major changes were not applied without an Expo compatibility review.

## Open verification gates

- **Database:** The complete DB suite requires an isolated PostgreSQL/PostGIS target. Docker and `psql` are unavailable on this machine. The configured `vt-staging` target is shared, so no destructive integration or migration replay was run against it.
- **Hosted:** Verify the exact deployed API/Fleet/Vendor revision, then run signed-in account, business-switch, assignment, billing and Vendor journeys. The local browser suite does not cover these.
- **Android:** Build/install the matching development APK and exercise SecureStore upgrade/restart/sign-out, offline location replay after a lost response, incident history, trip completion and evidence. Physical-device camera, GPS, background and push delivery need separate evidence and Android FCM configuration.
- **Release operations:** Confirm worker effects, backup/restore on a disposable target, rollback, and monitoring. GitHub Actions remains disabled under the account budget policy; local checks are the current evidence source.

The [release checklist](../team/release-checklist.md) remains open until those gates have recorded results.
