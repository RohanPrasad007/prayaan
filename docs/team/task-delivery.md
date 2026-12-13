# Task delivery and QA handoff

Current workflow, agreed 13 December 2026. Lakshay Goyal implements across
the API, database, Driver, Vendor, Fleet and Admin. Rohan Prasad independently
tests delivered work. Shivendra and Umra are unavailable for current delivery.
The [ownership map](ownership-and-review.md) records the longer-term area map.

## Take one implementation card

1. Follow the list requested by Lakshay, taking its first ordered actionable
   card. Read the full description, comments and linked prerequisites first.
   Do not silently replace an Intake request with a Ready task.
2. Check current main, open PRs and existing QA cards to avoid duplicate work.
   Resolve unclear product decisions before implementing behavior that depends
   on them. If a proposal is obsolete, record its approved replacement.
3. Set both the actual card member and owner label to Lakshay. Keep affected
   area labels, remove conflicting owner labels, and move it to In progress.
4. State the user-visible goal and acceptance cases. Implement the entire
   agreed scope, including affected clients; an API alone does not finish a
   cross-app card. A real dependency gets a linked card and exact start condition.

## Implement, document and merge

Use the [Git handbook](git-handbook.md) for branches, commits and PRs and the
[development workflow](../development/workflow.md) for runnable checks.

- Update the affected documentation with the implementation. Keep dated
  evidence as history rather than presenting an old revision as current status.
- For API changes, include authorization scope, request/response/error contracts,
  generated types where applicable, and tests for every affected client adapter.
- Record ordered migration names and application evidence. Applied migrations
  are immutable. Check the [database target](../database/README.md) before writes;
  use guarded local fixtures for destructive or synthetic journey tests.
- Update environment templates and the private handoff when variables change;
  never paste secret values into cards, PRs, logs or documentation.
- Run checks appropriate to the change and record commands, results, revision
  and limitations in the PR. A docs-only correction needs docs/link checks,
  not a claim that the runtime was retested.
- Review the final diff and merge the PR after resolving conflicts and blocking
  findings. Record the merged main revision. Actions being unavailable does not
  replace local verification or authorize weakening branch protection.

## Give Rohan a reproducible QA card

Create a separate card in Review, assigned to Rohan with Owner: Rohan and the
affected area/quality labels. Link both cards. Reuse an existing matching QA
card instead of creating a duplicate. Include this brief:

```text
Implementation card / merged PR / exact revision:
Goal and affected apps:
Environment and API/app/build versions:
Setup and synthetic fixture identifiers (no credentials):
Steps and expected results, including failure/authorization cases:
Local checks already passed:
Hosted/device/provider checks still required and exact blockers:
Evidence to attach: version, steps, expected/actual, redacted logs/screenshots.
```

For documentation work, QA is a walkthrough of the documented process and
links; it does not establish application acceptance. For a defect found during
QA, link the failure and remediation card/PR. Keep acceptance unresolved until
Rohan records a passing retest of the fix at an identified revision.

## Close only the work demonstrated

Move Lakshay's implementation card to Done only after full agreed scope,
appropriate checks, merged PR, updated docs and the linked QA handoff are
complete, and Lakshay has authorized closing it. His current task-by-task
instruction includes closure; an explicit instruction to leave it open wins.
Leave Rohan's QA card in Review and incomplete until independent testing passes.

An implementation merge is not hosted, native-device, real-bank or official
document acceptance. Record unavailable environments and external prerequisites
on the QA card. Do not turn synthetic receipts or files into claims of real
settlement or official verification. Current project evidence belongs in
[status](../status.md), not an old coordination card.

This workflow does not start a scheduler, change repository access or notify
external parties. It replaces the old backend-to-separate-client ownership
instructions on the [coordination card](https://trello.com/c/EaJ6EjcL).
The [7 December delivery record](task-delivery-2026-12-07.md) remains historical.
