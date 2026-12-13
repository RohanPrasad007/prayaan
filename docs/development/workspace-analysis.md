# Workspace analysis and task runs

Knip and Turborepo are available from the root. They do not replace the
existing `npm run typecheck`, `npm test`, or `npm run build` release commands.

Use `npm run knip` for the current unused-code inventory. Its findings and
triage rules are in the [Knip inventory](knip.md).

Use `npm run turbo:typecheck` for repeated local typechecks. Turbo hashes the
workspace inputs and uses only the local `.turbo/` cache; there is no remote
cache configuration. A second unchanged run should report cache hits. Changes
to the dependency policy or generated OpenAPI invalidate these typechecks.

`npm run turbo:build` and `npm run turbo:test:frontends` are task runners, but
their tasks have `cache: false`. Builds can depend on deployment variables,
and the driver/fleet tests can depend on runtime state. These commands pass
the local environment through and limit concurrency to avoid running multiple
Next builds at once. The API's full `test` script includes database tests, so
it is deliberately excluded from the frontend test command. Use the root
`npm test` for the deterministic cross-workspace suite and the documented
database integration command when its database is available.

If a cached typecheck looks wrong, run `npx turbo run typecheck --force` and
compare the result. Do not enable remote caching or cache build/test results
without defining every relevant environment input and checking the artifacts
for credentials.
