# Documentation audit — 4 December 2026

> Historical record — current status: [VT status](../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

## Scope and evidence

This review compared the maintained `docs/` tree with the repository at
`main` commit `02ebbfc`, the checked-in environment templates and route
schemas, GitHub workflow and branch settings, and the connected project lists.
The `archive/` documents and dated rehearsal/audit records remain historical
evidence; their old results were not rewritten as current passes. This is a
documentation consistency review, not a signed-in release test.

Checks run from the repository root:

| Check                        | Result                                                                                                                         |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `npm run docs:check`         | Passed for 149 Markdown files after this report was added                                                                      |
| `npm run env:check`          | Passed: API 55 template variables, fleet 9, vendor 8, driver 4; all statically referenced variables covered                    |
| `npm run deps:check`         | Passed across six workspaces                                                                                                   |
| `npm run openapi:check`      | Passed: 209 operations, 86 typed request bodies, 201 typed responses                                                           |
| `gitleaks dir --redact docs` | Passed: no leaks found in the current documentation tree                                                                       |
| GitHub settings              | Nine workflows disabled; `main` requires zero status-check contexts                                                            |
| Supabase project list        | `vt-staging` (`aqziacloliklfqxvtzjj`) is `ACTIVE_HEALTHY` in `tester`                                                          |
| Vercel project list          | `vt-api`, `vt-fleet-owner`, and `vt-vendor-web` exist in `akuma-lakshays-projects`                                             |
| GitHub collaborators         | Access was checked on 4 December; this historical snapshot does not establish the current four-person rights group             |
| Code-path scan               | Current docs resolve all referenced repository paths; one removed seed-script path remains in a clearly dated historical audit |

The project lists verify project identity, not the health, configuration, or
revision of a deployed application. No database mutation, secret read, or
signed-in browser/device journey was performed for this audit.

## Corrections made

- Current verification, release, API-contract, dependency, and app-test guides
  now say that GitHub Actions is disabled for the exhausted account budget.
  PR authors record affected local checks and skipped checks; a local pass is
  not an independent CI pass.
- The environment matrix and vendor integration guide now match both apps'
  runtime guards: fleet `local` mode and vendor mock mode are test-only. The
  fleet service and API handoff guides now make the same boundary explicit.
- The dependency guide now records the vendor's actual React Hook Form and
  resolver usage. The Zod/OpenAPI guide now covers the route groups already
  migrated and uses the current contract-generation command.
- The monorepo migration plan is labelled historical. The status page keeps
  its 2 December test counts attached to their original commit rather than
  presenting them as results for current `main`.
- The driver device record now separates its 1 December mock/sync findings
  from the current API-only runtime and SQLite outbox, and marks the iOS
  GitHub workflow disabled.
- The bundle-analysis guide now points to the generated report inside `.next`
  and marks its old mock-mode measurements as historical, not a current
  connected-build baseline. The older demo-removal inventory also carries a
  historical notice.
- The Git handoff was updated to reflect the access snapshot available at the
  time; current membership and access must be verified separately.

## What remains outside this review

- Verify exact Vercel deployment revisions, browser authentication, and the
  full vendor/fleet/Android journeys before a release claim.
- Recheck external provider settings and secret values through their owning
  accounts; template coverage cannot prove configured runtime values.
- The encrypted 3 December full-stack env handoff exists, but its contents
  were not decrypted or compared with the current templates in this audit.
  Revalidate it securely before sharing with teammates.
- Continue the [tooling migration](../development/tooling-implementation-plan.md)
  and record new test evidence against the exact code revision it exercises.
