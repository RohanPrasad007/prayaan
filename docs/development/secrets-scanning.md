# Secret scanning

The checked-in Gitleaks workflow is designed to scan reachable commits in a full checkout on pull requests and pushes to `main`. Hosted execution depends on the current workflow/account state; the dated project audits recorded Actions disabled for budget. Run the local command for actual evidence. The workflow invokes the pinned CLI directly, avoiding GitHub API pagination.
It also runs locally through `npm run secrets:check`. The CI action and local
command use Gitleaks 8.30.1; the CLI is installed separately from npm.

## Install and run locally

Download the binary for your operating system from the
[Gitleaks 8.30.1 release](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1),
put `gitleaks` (or `gitleaks.exe` on Windows) on your `PATH`, and verify with
`gitleaks version`. On macOS, Homebrew is also supported. Then run from the
repository root:

```sh
npm run secrets:check
```

The command scans Git history, not untracked files. Never commit a real secret
to test it. To test the detector, pass a synthetic value through `gitleaks
stdin --redact` without saving it in the repository.

## Handling a finding

1. Treat a real credential as exposed even if a later commit removes it. Revoke
   or rotate it, then remove it from the current code and coordinate any history
   cleanup with Lakshay.
2. For a false positive, verify the source and add only its exact fingerprint to
   `.gitleaksignore` in a reviewed PR. Explain why it is harmless. Do not disable
   a detection rule or ignore a whole path to make a check pass.
3. Rerun `npm run secrets:check` and the PR check after the fix.

Two ignore entries are token examples ending in an ellipsis in an old
`fleet-own/Document/API_CONTRACT_REFERENCE.md` commit. The third is the reviewed
validation-prose fingerprint recorded in the
[13 December remediation](../operations/review-remediation-2026-12-13.md).
Only those exact historical findings are suppressed; new matches still fail.
