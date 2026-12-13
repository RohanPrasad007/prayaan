# Fleet-owner move runbook

> Historical record — current status: [VT status](../../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

Status: source move in progress; legacy deployment inventory is intentionally discarded because `vt` will use fresh hosting.

## Scope

Move the `@vt/fleet-owner` Next.js application from `fleet-own/` to
`apps/fleet-owner/` without changing its package name, routes, environment
variable names, or application behavior. The only runtime-default change is to
replace the discarded legacy hosted API URL with the local API at
`http://localhost:4000`; fresh hosted URLs are injected through environment
configuration. The move is its own pull request and does not include framework
or dependency upgrades.

## Verified current state

- Previous source root: `fleet-own/`
- Current source root: `apps/fleet-owner/`
- Package: `@vt/fleet-owner`
- Runtime: repository Node 26 and npm 11.17.0
- Framework: Next.js 16 App Router, React 19, and Tailwind CSS 4
- Root commands: `dev:fleet`, `build:fleet`, `start:fleet`, and the fleet portion
  of `test:frontends`
- Required check: `Fleet owner verify`
- Build gate: typecheck, 371 tests, and production build
- Hosting is intentionally fresh; no legacy project setting or URL is authoritative.
- Hosting namespace: `vt`; recommended independent project name: `vt-fleet-owner`.

The application has no repository-relative imports outside its own source
root. Its Vitest aliases resolve from `import.meta.dirname`, so they move with
the application. `next.config.ts` contains route redirects but no root-relative
filesystem assumptions.

## Environment contract

Preserve these names and their existing deployment scopes and values:

- `NEXT_PUBLIC_APP_NAME`
- `NEXT_PUBLIC_BRAND_SHORT_NAME`
- `NEXT_PUBLIC_SUPPORT_EMAIL`
- `NEXT_PUBLIC_VT_API_BASE_URL`
- `NEXT_PUBLIC_API_BASE_URL`
- `NEXT_PUBLIC_DATA_MODE`
- `NEXT_PUBLIC_API_TIMEOUT_MS`

These variables are browser-visible. No secret value is required for the code
move, and no value should be copied into Git. The ignored local `.env` must move
with the application or be recreated from `.env.example` without printing its
values.

## Fresh deployment contract

| Field             | Required value                                                                                                         |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Hosting namespace | `vt`                                                                                                                   |
| Project name      | `vt-fleet-owner`                                                                                                       |
| Root directory    | `apps/fleet-owner` when the provider installs inside the app; repository root when it supports root workspace commands |
| Install command   | `npm ci` from the repository root                                                                                      |
| Build command     | `npm run build:fleet` from the repository root                                                                         |
| Output            | Next.js-managed output                                                                                                 |
| Node version      | 26                                                                                                                     |
| Production URL    | New URL assigned to the `vt-fleet-owner` project                                                                       |
| Preview URL       | New preview deployment from the move pull request or later hosting PR                                                  |

No old root, project, URL, or environment value needs to be preserved. New
environment values must be configured from the tracked template and kept out of
Git.

## Mechanical code change

1. Start from protected, current `main` and create a focused branch.
2. Move `fleet-own/` to `apps/fleet-owner/` with `git mv` so file history is
   retained.
3. Change the root workspace entry from `fleet-own` to `apps/fleet-owner` and
   regenerate the single root lockfile with the repository npm version.
4. Change both fleet workflow filters from `fleet-own/**` to
   `apps/fleet-owner/**`; keep the package-scoped commands unchanged.
5. Update the root README and current operational documentation to use the new
   path. Historical baseline statements may retain the old path when clearly
   labelled as history.
6. Update active fleet documentation that instructs contributors to use
   `fleet-own/`, including local-run and API-integration guides.
7. Confirm no tracked file outside historical documentation still depends on
   `fleet-own/`.

## Verification

Run from a clean checkout or after a clean root install:

```powershell
npm ci
npm ls --workspaces --depth=0
npm run typecheck --workspace=@vt/fleet-owner
npm test --workspace=@vt/fleet-owner
npm run build:fleet
```

The pull request must show all six required contexts. `Fleet owner verify` and
`Workspace verify` must run and pass; unaffected application checks may be
skipped successfully.

## Staging and production cutover

1. Create the fresh `vt-fleet-owner` project under the `vt` hosting namespace
   and configure the new environment values from `.env.example`.
2. Confirm the provider uses Node 26, installs from the repository root, and
   builds the fleet workspace.
3. Smoke `/login`, OTP verification, `/dashboard`, `/transport-requests`,
   `/vehicles`, `/drivers`, `/assignments`, and `/subscription` against the
   staging API configuration. Verify a deep-link refresh and one authenticated
   API read and mutation with a non-production account.
4. After preview passes, promote or create the production deployment and repeat
   the route, authentication, deep-link, and API smoke checks on its new URL.
5. Record the deployment result and timestamp in the pull request before merge
   or cutover completion.

## Rollback

If the fresh deployment fails, keep it unpublished and correct or revert the
move pull request. No legacy deployment needs restoration. Do not recreate
files manually or commit environment values.
