# Documentation policy

See the [10 December whole-folder consistency audit](../operations/documentation-audit-2026-12-10.md) for the complete document inventory, corrections and verification boundaries.

## Location

All maintained project documentation belongs under `docs/`. The root README is
only the repository entry point. `AGENTS.md`, licenses bundled with assets, and
machine/tool configuration are not project documentation and remain beside the
resources they control.

## Categories

- `apps/`: application-specific behavior and integration
- `api/`: API behavior, contracts, and integrations
- `architecture/`: current structure and migration decisions
- `product/`: product requirements, users, scope, and acceptance
- `technical/`: cross-system technical requirements and quality attributes
- `database/`: schema catalogue, migrations, roles, RLS, and persistence
- `design/`: current visual systems and interaction principles
- `decisions/`: architecture decision records
- `deployment/`: release environments and rollout
- `domain/`: cross-client business workflows
- `getting-started/`: contributor setup and environment
- `operations/`: executable runbooks
- `ai/`: coding-agent context and AI feature/data policy
- `references/`: glossary, commands, external systems, and authority map
- `security/`: trust boundaries and secure operation
- `team/`: onboarding, ownership, and review expectations
- `testing/`: verification strategy and commands
- `archive/`: superseded or historical material

## Quality standard

Every maintained document must state current paths and commands, link to the
authoritative contract rather than duplicate it, avoid live credentials and
legacy deployment assumptions, and distinguish implemented behavior from a
proposal or demo limitation. Use relative links within `docs/`.

Use [current status](../status.md) for dated verification and open release
gates. Keep proposals in their own clearly marked plan documents. A historical
changelog or release rehearsal is evidence from its date, not proof that a
later revision passed.

When moving or renaming documentation, update source comments, generators,
scripts, and links in the same pull request. Historical files should receive an
archive banner or be listed in the archive index so readers cannot confuse them
with current guidance.

The [9 December inventory](../operations/documentation-audit-2026-12-09.md)
records the PR #420 refresh. Keep detailed cross-client behavior in
[pooled freight](../domain/pooled-freight.md) and execution steps in the
[manual journey](../testing/pooling-account-to-delivery.md); app handbooks should
link those authorities rather than maintain a competing copy of the full flow.
