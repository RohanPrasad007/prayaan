# Team ownership and review

Use [task delivery and QA handoff](task-delivery.md) for the current Trello
lifecycle, complete handoff brief and implementation-versus-acceptance rules.

For each implementation task Lakshay takes, change both its owner label and
actual card member to Lakshay before implementation. Update affected docs with
the code. After implementation and local verification, create a separate Review
card labelled Owner: Rohan and assigned to Rohan, with linked PR/revision, setup
and acceptance cases. Close the implementation card only when its full scope is
implemented; independent QA remains on Rohan's card.

The [Git handoff](git-handbook.md) is the single guide for cloning, branches,
commits, PRs, checks, conflicts, and backups. This page answers who owns each
part of VT and whom to involve when a change crosses a boundary.

## Current delivery assignment (10 December 2026)

Lakshay is implementing changes across the API and all clients. Rohan handles
independent testing, especially Android and cross-app journeys. Shivendra and
Umra are unavailable for current delivery work. The table below records the
longer-term area map and rights group; it does not assign work to unavailable
members. Use the current Trello card for implementation and QA owners.

| Person                  | Primary work                                                                 | Main paths                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Lakshay Goyal           | Backend, database, integrations, AI research/evaluation/policy, and releases | `apps/api/`, `infra/database/`, `docs/ai/`, backend parts of `packages/api-contract/`, deployment configuration |
| Rohan Prasad            | Driver Android app                                                           | `apps/driver/`, driver guidance in `docs/`                                                                      |
| Shivendra Singh Kushwah | Vendor web                                                                   | `apps/vendor-web/`, vendor guidance in `docs/`                                                                  |
| Umra Niyaz              | Fleet owner web                                                              | `apps/fleet-owner/`, fleet guidance in `docs/`                                                                  |

Repository access is managed separately from this ownership map; confirm
collaborator access in GitHub before assigning a task. The human owner is accountable
for work produced with ChatGPT, Antigravity, or another coding assistant. An
assistant is not an independent reviewer. VT currently has no approved AI
product feature; see the [AI feature and data policy](../ai/feature-and-data-policy.md).

Workstream ownership and GitHub access do not determine copyright ownership.
The four-member admission rule and public-submission checks are in the
[rights and publication policy](../legal/project-rights-and-publication.md).

| Shared area                                                      | Coordination rule                                                                                                       |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `packages/api-contract/`, API routes, OpenAPI                    | Lakshay coordinates; affected client owners review behavior and update adapters in the same PR or linked follow-up      |
| `packages/ui/` and design tokens                                 | Lakshay coordinates current changes and checks both web apps; review ownership can return to available app owners later |
| Root `package.json`, `package-lock.json`, `config/`, CI, scripts | Lakshay coordinates with affected owners; avoid simultaneous lockfile changes                                           |
| `infra/database/migrations/`                                     | Lakshay owns ordering and rollback; applied migrations are append-only                                                  |
| `docs/`                                                          | The behavior owner updates central docs in the same PR; reviewers match the affected behavior                           |
| Environments and releases                                        | Lakshay coordinates credentials and deployment; secrets stay out of Git and client-visible variables                    |

For a cross-app API change, Lakshay records the contract and checks each
affected client. Rohan tests the resulting journey where assigned. Lakshay owns AI scope, data provenance, evaluation, privacy,
and server integration. Shared UI changes are checked
in both web apps. Any change to real payments, official verification or
documents, customer-data export, retention, authentication, new providers,
destructive migrations, or simulation labels needs Lakshay's review before
merge and release.
