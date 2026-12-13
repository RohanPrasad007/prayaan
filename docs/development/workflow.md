# Development workflow

## Branch and pull request flow

Use [task delivery and QA handoff](../team/task-delivery.md) for taking a
Trello card, completing its full implementation, and handing acceptance to Rohan.

Follow the [Git handoff](../team/git-handbook.md) for setup, task branches,
commits, PRs, checks, conflicts, and recovery. The
[ownership map](../team/ownership-and-review.md) names the people to involve.

## Root commands

| Command                        | Purpose                                                                 |
| ------------------------------ | ----------------------------------------------------------------------- |
| `npm ci`                       | Reproduce the locked workspace install                                  |
| `npm run typecheck`            | Type-check every workspace that defines the task                        |
| `npm test`                     | DB-target guard, shared UI, API units, driver, fleet, and vendor suites |
| `npm run lint`                 | Run available workspace linters                                         |
| `npm run secrets:check`        | Scan committed history with the installed Gitleaks CLI                  |
| `npm run knip`                 | Inspect unused code and dependency declarations                         |
| `npm run turbo:typecheck`      | Typecheck workspaces with local Turbo caching                           |
| `npm run turbo:build`          | Run workspace builds through Turbo without caching                      |
| `npm run turbo:test:frontends` | Run driver, fleet, and vendor tests through Turbo without caching       |
| `npm run test:api:db`          | Guard the VT target and run the database integration suite              |
| `npm run test:e2e:web`         | Run the controlled local fleet Playwright journeys                      |
| `npm run test:e2e:android`     | Run Maestro on an installed Android development build                   |
| `npm run deps:check`           | Verify workspace dependency versions match                              |
| `npm run env:check`            | Verify environment templates cover application code                     |
| `npm run docs:check`           | Check documentation links and structure                                 |
| `npm run storybook`            | Review shared components under both web app themes                      |
| `npm run storybook:build`      | Verify the shared component review build                                |
| `npm run build`                | Build every buildable workspace                                         |
| `npm run openapi:check`        | Verify generated API inventory and integration contract                 |
| `npm run format -- <path>`     | Format specified supported files outside the ignored paths              |
| `npm run format:staged`        | Format only staged supported files (also runs on commit)                |

Prefer `npm run <task> --workspace=@vt/<name>` for a focused check.

The fleet and vendor apps share `config/eslint/next.mjs` and retain their
documented React Compiler rule exceptions until those components are cleaned
up. Run `npm run lint` for the current baseline and record the affected app's
result on each PR while Actions is disabled. Use the [Knip inventory](knip.md)
to triage existing code findings.
Follow [secret scanning](secrets-scanning.md) for Gitleaks setup and
finding triage. Husky runs `lint-staged` on commit with a 6,000-character argument budget, splitting large staged sets to stay within Windows command-line limits. It formats only staged supported files, then
re-stages those formatting changes. Prettier uses each web app's Tailwind 4 stylesheet for class ordering. Driver files disable that plugin because NativeWind uses Tailwind 3; ordinary Prettier formatting still runs. The root
`.prettierignore` excludes generated contracts, the endpoint reference table
whose raw rows feed OpenAPI descriptions, migration history, reference data,
build output, and secrets. A new clone activates the hook through
`npm ci`; run `npm run prepare` if Git hooks were disabled during install.
Production and CI installs skip hook activation so they can omit dev dependencies.
The shared UI formatter uses the vendor Tailwind entrypoint for utility order;
the apps still supply their own runtime brand tokens. Pass a file or directory
to `npm run format -- <path>`; it does not format the whole repository by default.

## Change rules

- Inside a runtime transaction, pass its client to
  [business authorization](../architecture/transaction-business-authorization.md)
  and keep related SQL on that client; do not acquire another pool connection.
- Route behavior changes update the endpoint reference, OpenAPI generator or
  schemas, affected client adapter guidance, and tests in the same PR.
- Migration files are ordered, immutable after application, and verified by
  checksum. Never edit a migration already adopted by a shared database.
- Environment additions update the app template and environment guide without
  adding a real value.
- UI changes preserve loading, empty, error, unauthorized, and responsive
  states and meet keyboard and screen-reader expectations.
- Dependency changes use the root npm workspace and commit the root lockfile.
- Do not combine structural moves, schema moves, hosting cutovers, and feature
  changes in one PR.

## Documentation changes

All documentation lives under `docs/` except the root README entry point and
tooling instruction files such as `AGENTS.md`. Follow the
[documentation policy](../contributing/documentation.md).
[Local handoff tooling](../team/environment-handoff.md) provides `env:handoff:create`, `env:handoff:verify` and `env:handoff:test`. It requires the optional pinned Python dependencies, not a cloud CI run.
