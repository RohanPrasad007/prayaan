# AI-assisted engineering playbook

## Before editing

1. Read repository instructions and the relevant documentation index.
2. Inspect current code, tests, manifests, migrations, and environment templates;
   do not infer behavior from filenames or archived plans.
3. Check worktree status and preserve unrelated user changes.
4. Identify the source of truth and the minimum verification matrix.
5. State material assumptions; stop when a missing product/security decision
   would change the result.

## During implementation

- Prefer existing boundaries and helpers over parallel frameworks.
- Keep route validation, domain decisions, persistence, and presentation separate.
- Use workspace commands and the root lockfile.
- Update contracts, documentation, environment templates, tests, and operational
  guidance in the same change when behavior crosses those boundaries.
- Never fabricate test results, deployment state, external-provider success, or
  source citations.
- Avoid broad mechanical rewrites unless the task is explicitly structural and
  the diff remains reviewable.

## Verification by change type

| Change | Minimum evidence |
| --- | --- |
| Docs | placement/link check, command/path audit, source-of-truth review |
| Vendor/fleet | typecheck, lint/tests as configured, production build |
| Driver | typecheck, test, Expo Doctor, export; device smoke for native risk |
| API | typecheck, focused units, contract check, build |
| Database/auth | isolated replay, runtime role, positive and negative RLS tests |
| Workspace/dependency | clean `npm ci`, workspace listing, all typechecks/tests/builds |

## Review checklist for generated code

- Is every external input validated and every error safe?
- Are actor, tenant, and participant checks complete?
- Could retry or concurrency duplicate a business effect?
- Are money, time zone, units, and enum mappings correct?
- Does it work on Linux CI as well as Windows development?
- Does native/web bundling accidentally import server-only code?
- Are loading/error/offline/accessibility states covered?
- Are logging and telemetry free of secrets and unnecessary PII?
- Does documentation describe implemented truth rather than intention?

## Handoff format

Report the outcome, important files, verification actually run, known limitations,
and any required operator action. Distinguish local evidence from CI, preview,
device, or production evidence.
