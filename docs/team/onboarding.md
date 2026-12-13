# Joining the VT team

Start here when Lakshay gives you access to the private VT repository. The
[Git handoff](git-handbook.md) gives the commands and PR steps. The
[ownership map](ownership-and-review.md) says who makes decisions in each area.
For current work, Lakshay implements across the monorepo and Rohan tests
assigned journeys; Shivendra and Umra are unavailable. The area table below
is a reference for future onboarding, not a current task assignment.
Follow [task delivery and QA handoff](task-delivery.md) for current card ownership,
implementation completion, and independent acceptance evidence.

## Lakshay prepares the handoff

1. Confirm the person's current access to `LaKsHaY5280/vt` and invite them
   when they are ready to contribute.
2. Give them one small task using the five-line brief in the Git handoff:
   owner, goal, area, done when, and when to ask Lakshay.
3. Give only the env values and provider access that their task needs through
   a private channel. Do not put credentials in GitHub issues or PRs.
4. Review their first PR with them and handle the merge.

## The new contributor's first hour

1. Accept the GitHub invitation, follow [local setup](../getting-started/setup.md),
   and clone `vt` once. Read the task checklist in the [Git handoff](git-handbook.md).
2. Read the [project overview](../project-overview.md) and your area below.
   Read the deeper PRD, TRD, API, and database docs when your task requires
   them; do not try to memorize the whole project on day one.
3. Make one useful docs correction in your area on a task branch. Run
   `npm run docs:check`, open a PR, and go through review with Lakshay.
4. Take an app or AI task only after the first PR flow makes sense.

| Person                  | Code area                                                  | Start with this doc                                                     |
| ----------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------- |
| Rohan Prasad            | `apps/driver/`                                             | [Driver development reference](../apps/driver/development-reference.md) |
| Shivendra Singh Kushwah | `apps/vendor-web/`                                         | [Vendor overview](../apps/vendor-web/overview.md)                       |
| Umra Niyaz              | `apps/fleet-owner/`                                        | [Fleet overview](../apps/fleet-owner/overview.md)                       |
| Lakshay Goyal           | `apps/api/`, `infra/database/`, `docs/ai/`, AI integration | [API and AI overview](../api/overview.md)                               |

Before a release or a cross-app change, follow the relevant
[development workflow](../development/workflow.md), [testing guide](../testing/README.md),
and [release checklist](release-checklist.md).
