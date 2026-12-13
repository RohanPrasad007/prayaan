# ADR 0004: centralized documentation

**Status:** Accepted

## Context

Guides, plans, contracts, and READMEs were scattered through application source,
backend folders, and imported design directories. Links and claims diverged, and
teams could not identify current authority.

## Decision

All maintained project documentation lives under `docs/`, organized by product,
technical, architecture, app, API, database, domain, design, testing, security,
deployment, operations, AI, team, decisions, references, and archive. Root README
is an entry point. Tool instruction files and asset licences remain with their resources.

## Consequences

Behavior changes update central docs in the same PR. `npm run docs:check`
checks placement and case-sensitive local links; run it locally while GitHub
Actions is disabled. Historical imports remain archived and are not current
authority.
