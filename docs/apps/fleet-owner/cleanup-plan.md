# Fleet cleanup: first bounded slice

Current delivery: Lakshay implements; Rohan independently tests. The inventory below is dated 7 December and must be rerun before removing code. This is the scope
review deliverable for [cleanup owner website](https://trello.com/c/2Q1G05AM),
not evidence that code has already been removed.

## Proposed scope and benefit

Retire the unused local `Input` and `Select` implementations and their barrel
exports after confirming the consumer inventory again on the implementation
branch. This removes 271 lines of duplicate control implementation and avoids
maintaining two unused Fleet control APIs alongside the shared web primitives.
No runtime bundle-size or performance improvement has been measured or promised.

Inventory at `978ebe0f430b93debdb9fe2df6d6a77b24d8034f` (7 December 2026):

| File under `apps/fleet-owner/src/` | Evidence                                                                                      | Proposed change                                                                           |
| ---------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `components/common/Input.tsx`      | 138 lines; no production consumer found                                                       | Remove after repeat consumer audit                                                        |
| `components/common/Select.tsx`     | 133 lines; no production consumer found                                                       | Remove after repeat consumer audit                                                        |
| `components/index.ts`              | Re-exports both controls; other exports have live consumers                                   | Remove only the two exports                                                               |
| `tests/theme.components.test.tsx`  | Imports both through the barrel and tests their legacy presentation/disabled/loading behavior | Remove only their obsolete test groups and imports when their implementations are removed |

Both types (`InputProps`, `SelectProps`, `SelectOption`) are local to these
implementations in this revision. The theme test is a real consumer; these files
must not simply be deleted while leaving the test imports behind. Other theme
and state tests remain useful and stay in place.

## Audit before implementation

1. Fetch main and inspect concurrent PRs. Repeat a repository-wide search for
   `common/Input`, `common/Select`, their exported types, relative paths and
   barrel imports. Read every `@/components` import, including multiline,
   namespace and re-export consumers; a direct-path search alone is insufficient.
2. Check `components/index.ts`, TypeScript aliases and dynamic imports. At the
   audited revision the app's route loaders import colocated views, not these
   controls. Production barrel consumers use other components (for example
   Button and StatusBadge). Retain those exports.
3. Inspect the authoritative `src/app` route tree and navigation definitions.
   No route, sidebar item, page or connected service is part of this removal.
4. Stop the deletion if a new production consumer appears. Migrate it in a
   separate bounded change, preserving labels, refs, loading/disabled behavior,
   prefix/icon adornments, inline validation, theme and keyboard operation.
   Shared [web UI guidance](../../design/shared-ui.md) applies. A native select
   and a custom select have different behavior; do not swap them blindly.

Useful starting searches from the repository root:

```sh
rg -n 'common/(Input|Select)|InputProps|SelectProps|SelectOption' apps packages
rg -n "from ['\"].*components['\"]" apps/fleet-owner/src
rg -n 'import\(|require\(' apps/fleet-owner/src
```

Read the matching imports rather than treating search counts as proof. Include
relative paths, namespace imports, tests and re-exports in the manual inspection.

## Implementation and verification order

1. Make one independent branch from current main. Remove the two components,
   their two barrel exports and only their retired theme-test groups.
2. Run Fleet tests, TypeScript, lint and production build from the repository root:

   ```sh
   npm run test --workspace=@vt/fleet-owner
   npm run typecheck --workspace=@vt/fleet-owner
   npm run lint --workspace=@vt/fleet-owner
   npm run build --workspace=@vt/fleet-owner
   npm run docs:check
   ```

3. Confirm no stale references remain and no routes or navigation entries changed.
   Verify quote create/revision validation and pending feedback, vehicle
   registration and dispatch readiness still have their existing coverage.
   Do not remove tests just to make a failing dependency disappear.
4. On a connected review deployment, smoke-check `/quotes`, `/vehicles`, and a
   transport request's assignment screens with keyboard and mobile width. Record
   revision, outcome and any existing backend blocker separately from cleanup.
5. Include the inventory, diff, check results and rollback instructions in the
   cleanup PR. Revert that single cleanup commit if a missed consumer is found.
   Move the implementation card to Review after checks; do not mark connected
   acceptance complete from unit tests alone.

## Boundaries and related work

This scope does not remove Fleet Button, Modal, feedback states, routes, API
repositories, assignment recovery or quote business rules. The local Button has
live consumers and needs a behavior audit before any future migration.

[Carrier quote shared controls PR #329](https://github.com/LaKsHaY5280/vt/pull/329)
is a separate screen migration, not a prerequisite for retiring these unused
local controls. [Vehicle registration PR #327](https://github.com/LaKsHaY5280/vt/pull/327)
and [dispatch follow-up PR #325](https://github.com/LaKsHaY5280/vt/pull/325) must
retain their behavior during later cleanup. Check merge status before starting;
these links do not assert the PRs have merged.

The scoping card can enter Review with this document. A code-removal delivery
requires its own implementation evidence after scope review, rather than
claiming this planning PR performed the deletion.
