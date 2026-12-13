# Fleet owner testing

[Fleet pending OTP regression](../../testing/fleet-pending-otp-2026-12-11.md) covers mailbox tab/app return, unauthenticated restoration, reload and submission while retaining explicit logout/private cleanup.

The [duplicate registration record](../../testing/fleet-duplicate-registration-2026-12-11.md) covers the real HTTP error-envelope path through repository/service to focused RHF field feedback, corrected retry, unrelated failure classification and delayed old-scope responses.

The app uses Vitest, jsdom, and React Testing Library. Tests live in
`apps/fleet-owner/src/tests`; run them from the monorepo root:

```sh
npm run test --workspace=@vt/fleet-owner
npm run typecheck --workspace=@vt/fleet-owner
npm run lint --workspace=@vt/fleet-owner
npm run build:fleet
```

The 2 December 2026 local snapshot passed 427 fleet tests. This count is
dated, so use the current runner output for a later revision. The suite
covers components, services, repositories, forms, and selected connected API
boundaries. Mocked requests and local storage behavior do not prove the live
database or browser session journey.

`npm run test:e2e:web` builds connected API-mode web apps and runs isolated browser guards, controlled API responses, accessibility and visual checks. It does not use the removed Fleet local-data mode. See [web E2E](../../testing/web-e2e.md) for its scope. A connected
release also needs signed-in document, assignment, reassignment, subscription,
session refresh, and tenant switching checks against the current target.
Record results in the [release checklist](../../team/release-checklist.md)
and read the [status page](../../status.md) for open gates. GitHub Actions is
disabled while the account budget is exhausted; report local results in the PR.

## Current pooling and receipt acceptance

Use [the full six-actor guide](../../testing/pooling-account-to-delivery.md),
not a second ordinary assignment, to test an occupied truck. The default
`node scripts/test-pooling-mvp.mjs` exercises real HTTP/PostgreSQL/RLS with a
fixture road provider; `--live-routing` consumes provider credits and is a
separate explicit check. Test stale previews, racing claims, truck opt-out,
missing GPS, failed road geometry, capacity/deadlines and fixed accepted amounts.
Receipt readiness gates each Buyer PIN; successful Driver verification completes only that delivery. Other orders remain independent, without another carrier email sign-off.
