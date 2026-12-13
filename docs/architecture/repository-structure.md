# Repository structure

```text
.
├── apps/
│   ├── api/                 Express API runtime and worker code
│   ├── admin-web/           Next.js internal platform operations
│   ├── driver/              Expo driver application
│   ├── fleet-owner/         Next.js fleet portal
│   └── vendor-web/          Next.js buyer/seller portal
├── data/reference/          Versioned reference catalogue inputs
├── scripts/                 Repository checks, contracts, and operator tools
├── infra/database/migrations/ Ordered PostgreSQL migration authority
├── packages/
│   ├── api-contract/        Generated API types and verified public slices
│   └── ui/                  Shared shadcn web primitives and token bridge
├── config/                 Shared dependency version policy
├── docs/                    All maintained project documentation
├── .github/workflows/       Path-aware workflow definitions (runner state must be checked)
├── package.json             Root npm workspace and task entry points
└── package-lock.json        Single dependency lockfile
```

## Ownership rules

- Runtime source belongs in its application folder.
- Cross-project documentation belongs in `docs/`, never beside source files.
- App-specific documentation belongs in `docs/apps/<app>/`.
- API contracts and integration guidance belong in `docs/api/`.
- Shared packages expose narrow, reviewed boundaries and must not import an
  application runtime. `api-contract` is type-only; HTTP behavior stays in apps.
- Database and persistence guidance belongs in `docs/database/`.
- Runbooks belong in `docs/operations/`; deployment policy belongs in
  `docs/deployment/`.
- Superseded plans, imported product briefs, and dated audits belong in
  `docs/archive/` and must not be presented as current behavior.
- Generated build output, dependency directories, local environments, and
  provider metadata are untracked.

## Workspace names

| Folder                  | npm workspace      |
| ----------------------- | ------------------ |
| `apps/api`              | `@vt/api`          |
| `apps/admin-web`        | `@vt/admin-web`    |
| `apps/driver`           | `@vt/driver`       |
| `apps/fleet-owner`      | `@vt/fleet-owner`  |
| `apps/vendor-web`       | `@vt/vendor-web`   |
| `packages/api-contract` | `@vt/api-contract` |
| `packages/ui`           | `@vt/ui`           |

Use workspace names in commands so scripts survive folder moves.
