# Vendor web move runbook

> Historical record — current status: [VT status](../../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

Status: source move in progress; hosting will be provisioned fresh.

## Scope

Move `@vt/vendor-web` from the misspelled `ecommernce/` directory to
`apps/vendor-web/` without changing its package name, routes, or application
behavior. Replace legacy hosted API defaults with the local API at
`http://localhost:4000`; fresh hosted URLs are supplied through environment
configuration.

## Source contract

- Previous source root: `ecommernce/`
- Current source root: `apps/vendor-web/`
- Runtime: Node 26 and npm 11.17.0
- Framework: Next.js App Router and React 19
- Required check: `Vendor web verify`
- Fresh hosting namespace/project: `vt` / `vt-vendor-web`

The move uses `git mv`, keeps `@vt/vendor-web` as the workspace name,
and updates the root workspace, lockfile, CI path filters, and active docs. No
dependency or framework upgrade belongs in this pull request.

## Verification

From the repository root:

```bash
npm ci
npm ls --workspaces --depth=0
npm run typecheck --workspace=@vt/vendor-web
npm run lint --workspace=@vt/vendor-web
npm run build:vendor
```

The build must preserve the route map and load app-local assets. The source
tree must not contain the discarded legacy hostname.

## Fresh deployment contract

| Field             | Required value                                              |
| ----------------- | ----------------------------------------------------------- |
| Hosting namespace | `vt`                                                        |
| Project name      | `vt-vendor-web`                                             |
| Source root       | `apps/vendor-web`                                           |
| Install           | `npm ci` from the repository root                           |
| Build             | `npm run build:vendor` from the repository root             |
| Runtime           | Node 26                                                     |
| Environment       | New values based on `apps/vendor-web/.env.example`          |
| URL               | New preview and production URLs assigned to `vt-vendor-web` |

Deploy to preview first. Smoke the landing page, authentication, both vendor
dashboards, catalogue, cart, checkout, orders, and one authenticated API read
and mutation. Promote only after those checks pass.

## Rollback

If the fresh deployment fails, leave it unpublished and fix or revert the move
pull request. There is no legacy deployment to restore and no legacy hostname
or environment value to preserve.
