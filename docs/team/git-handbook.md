# VT team Git handoff

**Repository:** [LaKsHaY5280/vt](https://github.com/LaKsHaY5280/vt) (private)
**Shared branch:** `main`
**Your branch:** `<your-name>/<one-task>`, for example `umra/fleet-doc-clarity`
**Merge owner while the team learns Git:** Lakshay

This page is the routine for VT. Read it once, then use the [task checklist](#task-checklist)
for each change. The four-person rights group is Lakshay Goyal, Rohan Prasad,
Shivendra Singh Kushwah, and Umra Niyaz. GitHub access is a separate setting:
check the live collaborator list before assigning a task, and use the
[unanimous admission rule](../legal/project-rights-and-publication.md) before
adding a new member.

**Current assignment (10 December 2026):** Lakshay implements across the
monorepo; Rohan tests assigned journeys. Shivendra and Umra are unavailable.
The area table and examples below are a handoff process for when contributors
are available, not current Trello assignments. Lakshay runs the affected app
checks and requests Rohan's QA evidence on the separate review card.

## Who changes what

| Person                  | Work here                                                           | Check before handing off                                                                                                                             |
| ----------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lakshay Goyal           | `apps/api/`, `infra/database/`, `docs/ai/`; backend, AI, and policy | `npm run typecheck --workspace=@vt/api`, `npm run test:api:unit`, and `npm run docs:check`; add `npm run openapi:check` when an API contract changes |
| Rohan Prasad            | `apps/driver/`                                                      | `npm run typecheck --workspace=@vt/driver` and `npm run test --workspace=@vt/driver`; show the changed Android screen or flow                        |
| Shivendra Singh Kushwah | `apps/vendor-web/`                                                  | Vendor typecheck, lint, test, and build; show changed web screens                                                                                    |
| Umra Niyaz              | `apps/fleet-owner/`                                                 | Fleet typecheck, lint, test, and build; show changed web screens                                                                                     |

Run these commands from the repository root (`vt`), after `npm ci` on a fresh
clone. GitHub Actions is disabled because the account budget is exhausted;
`main` currently requires zero status checks. Run and report the local checks
listed here for every PR. A queued, skipped, or failed Action is never evidence
that code passed. Re-enable Actions only if the team later has a budget.
The exact commands for each area are in the [testing matrix](../testing/README.md).
Keep all project documentation under `docs/`. VT has no approved AI product
feature yet; Lakshay uses the [AI policy](../ai/feature-and-data-policy.md)
before adding one.

## What Lakshay hands to a teammate

Give one task with these five lines in a GitHub issue or team message. This
example is a first documentation task, not an assigned issue:

```text
Owner: Umra
Goal: Clarify how fleet owners reach the driver list in the overview guide.
Area: docs/apps/fleet-owner/overview.md only.
Done when: the steps match the app and npm run docs:check passes.
Ask Lakshay if: the app and guide disagree about the route.
```

Replace the example with the real task. This makes the scope and handoff clear
before anyone starts. Do not give the same file or root lockfile to two people
at once. If a task needs another person's area, agree on the API or UI change
with them first; do not edit their app silently.

## First-time setup (once, after access is granted)

1. Accept the invitation to the private repository and sign in to GitHub from
   Git. Follow the [team environment handoff](environment-handoff.md) for your
   app's local settings. Never put private values in a PR or chat.
2. Install Git, Node, and npm using [local setup](../getting-started/setup.md).
   Set your own Git name and email. Clone **once**; if you already have a `vt`
   folder, open it instead of cloning a second copy.

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
git clone https://github.com/LaKsHaY5280/vt.git
cd vt
npm ci
git status
```

Replace the name and email with yours. A credential helper can complete HTTPS
sign-in; your GitHub account password is not the Git password. If access or
sign-in fails, ask Lakshay to check the invitation before trying a new clone.

For the first PR, make a **useful correction** to the docs for your area and
ask Lakshay to walk through the steps below. Start with the driver, AI, vendor,
or fleet guide under `docs/apps/` or `docs/ai/`; do not create a throwaway file.

## Task checklist

### 1. Start a branch

From the `vt` folder, check that `git status` is clean. Replace the example
branch with your name and the task. Use a new branch for every task.

```bash
git status
git switch main
git pull --ff-only origin main
git switch -c umra/fleet-doc-clarity
```

Never make a task commit on `main`. There are no permanent personal branches,
`develop` branch, or team `backup` branch in this routine.

### 2. Make and check the change

Edit only the task files. Run the checks in the owner table, plus
`npm run docs:check` if you changed docs. If you change an env template, run
`npm run env:check`; if you change dependencies, ask Lakshay to coordinate the
root lockfile and run `npm run deps:check`. Review AI assistant edits yourself.

### 3. Commit and push

Inspect `git status`. Stage **only** the intended files; the example below
stages the real fleet overview file used in the first-task example. Replace
it with the path you actually changed. Use
`git diff --cached --stat` to check what will enter the commit.

```bash
git status
git add docs/apps/fleet-owner/overview.md
git diff --cached --check
git diff --cached --stat
git commit -m "Clarify fleet driver list steps"
git push -u origin HEAD
```

Stage additional intended files with more `git add` commands. Do not stage
`.env` files, credentials, generated builds, or unrelated edits. After the
first push on this branch, `git push` is enough for later fixes.

### 4. Hand the PR to Lakshay

Open the link printed by `git push`. Set **base** to `main` and **compare** to
your task branch. Fill in these four lines:

```text
Changed: what the user or developer can now do.
Checked: exact commands run and their result.
Evidence: screenshot or device recording for a visible change; otherwise N/A.
Need from Lakshay: decision, API change, env value, or "nothing".
```

Lakshay reviews the first PRs from each newcomer and merges them. Attach the
exact local commands, results, and any skipped checks to the PR. Lakshay checks
the changed files and evidence before merging; an unrun check is not a pass.
If a local check fails, fix the same branch and push again. If the PR says it
is behind `main`, use **Update branch** when GitHub
offers it. If there is a conflict, stop and ask Lakshay to help. A provider
preview rate limit is different from a failing required code check; tell
Lakshay which one you see.

### 5. After merge

Lakshay squash merges and deletes the remote task branch. On your computer:

```bash
git switch main
git pull --ff-only origin main
```

Start the next task from this current `main` on a **new** branch. Do not reuse
the merged branch; squash merging can make old commits appear in a later PR.
Lakshay can help remove old local branches after confirming their PRs merged.

## When work crosses owners

- **A client needs a new API field:** Rohan, Shivendra, or Umra shows Lakshay
  the endpoint, current response, and field needed. Lakshay changes the API and
  `packages/api-contract/` first. The client owner updates their app after that
  contract PR is merged. Link the two PRs.
- **Both web apps need a shared component:** Umra and Shivendra agree on its
  behavior. Change `packages/ui/` in one PR and check both web apps.
- **An AI idea needs product code or user data:** Lakshay records the intended
  behavior, data source, and evaluation in `docs/ai/`, then reviews API,
  security, and release impact before implementation.
- **A database migration is needed:** Lakshay owns it. Do not edit an applied
  migration or run migrations on the shared database from a teammate's laptop.

The [ownership map](ownership-and-review.md) covers the remaining shared paths.

## If a step fails

| What you see                                               | Do this                                                                                                                          |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `not a git repository`                                     | Open the `vt` folder in the terminal and run `git status` again.                                                                 |
| `switch` or `pull` says local changes would be overwritten | Stop. Send Lakshay the output of `git status`; do not discard the files.                                                         |
| You staged a wrong file before committing                  | Run `git restore --staged path/to/file`, then check `git status`. Your edit stays on disk.                                       |
| Push is rejected or the PR is behind                       | Use **Update branch** on the PR if offered; otherwise ask Lakshay.                                                               |
| Merge conflict                                             | Stop and ask Lakshay to resolve it with you. Do not choose one side blindly.                                                     |
| A required check fails                                     | Open its log, fix the same branch, and push again. Ask the affected app owner if needed.                                         |
| You committed on `main`, lost work, or exposed a secret    | Stop before more pushes and tell Lakshay. Rotate or revoke an exposed credential; deleting it in a later commit is insufficient. |

Do not use force push, `reset --hard`, rebase, or delete `.git` as a repair
shortcut. Do not create another VT repo or copy files between clones to get
around Git. Work done by ChatGPT or Antigravity still needs your review and
the same checks.

## Lakshay's release and backup duties

Only Lakshay manages GitHub access, branch protection, merges, and release
snapshots while the team learns. GitHub Actions is disabled and the branch rule
requires no status checks, so local evidence and Lakshay's PR review are the
current gate. GitHub does not yet enforce a human approval. Add an approval rule later,
after the other three members have access and can make PRs comfortably.

Use a tag on tested `main` for a release point. Keep an offsite Git bundle
as an independent copy of tracked history. A `backup` branch in the same
repository does not protect against losing that repository. A bundle does not
include ignored `.env` files, provider settings, or the database; back those
up separately through secure systems. Do not merge the old `staging` branch
without reviewing its unique commits.

GitHub's [PR branch update guide](https://docs.github.com/en/pull-requests/how-tos/create-pull-requests/keeping-your-pull-request-in-sync-with-the-base-branch)
and the [Git bundle manual](https://git-scm.com/docs/git-bundle) are the
reference for those two operator workflows.
