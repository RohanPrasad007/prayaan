# ADR 0001: npm workspace monorepo

**Status:** Accepted

## Context

Four JavaScript/TypeScript applications were sourced from separate trees with
independent installs and inconsistent commands. Cross-app contract and CI changes
were difficult to reproduce.

## Decision

Use one private npm workspace, Node 26, npm 11, one root `package-lock.json`, and
stable `@vt/*` workspace names. Applications remain independently
deployable; no task runner/cache is required until measurements justify it.

## Consequences

Root install and dependency changes affect all workspaces and require broad
verification. Workspace-name commands survive folder moves. Independent nested
lockfiles and alternate package managers are not allowed.
