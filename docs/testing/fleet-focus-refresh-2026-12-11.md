# Fleet focus initialization regression - 11 December 2026

**12 December update:** [session read budgets and focus recovery](../architecture/session-read-budgets.md) add per-app server buckets, five-second completed-focus coalescing and bounded 429 retry. Private authority fails closed; a 429 can retain mounted drafts hidden/inert until fresh validation, while genuine identity/access loss still clears them. Earlier dated test totals below are historical.

Implementation: [Fleet P0](https://trello.com/c/acxpUjPT). The user prioritized
this fix before the whole-folder documentation audit. No API, migration,
environment or dependency change is required.

## Resulting lifecycle

Cold load/reload and explicit workspace selection still gate private pages.
Returning from DevTools, another tab or app runs a coalesced background check;
it does not set cold initialization, blank authentication or purge Query caches
before the result. An unchanged person, Fleet business, context state and
capability/choice set keeps the page, draft inputs and transport generation.
Display names and refresh timestamps do not create an authorization boundary.

Actual actor/workspace/access changes clear old private Query/local snapshots,
retire transport results and remount private descendants. Missing/expired auth,
invalid context and failed reads fail closed. Retryable failure shows **Retry
Fleet identity**; it does not become onboarding or claim cached verification.
Auth fetches honor the configured timeout. Older checks cannot replace a newer
login, selection or logout. Failed logout still suppresses focus restoration.
Pending OTP email/drafts survive unauthenticated focus and reload as in PR #481.

Cold unauthenticated-to-verified OTP success does not forcibly remount the OTP
component before its successful transition completes. A first implementation
attempt did so; the full onboarding suite caught it and the final fix remounts
on actual private-scope replacement instead.

## Verification

Passed: all **485 Fleet tests across 73 files**, Fleet typecheck and ESLint
with zero errors/warnings, production Fleet/Vendor builds through the browser
runner, and **8 Chromium Fleet identity journeys**, plus docs placement/links
and diff checks. The independent [Rohan QA card](https://trello.com/c/lTma310k)
is assigned and remains in Review. No hosted deployment was performed.

Local React/repository tests cover
coalescing, preserved input DOM/mount count and Query values, real actor/business/
permission changes, failure/expiry and late outcomes after explicit changes.
The production Chromium journey uses controlled API responses and the actual
vehicle-registration form, detects any initialization-screen insertion with a
MutationObserver, preserves its input DOM identity, delays a session response,
checks repeat focus coalescing and verifies failure/retry. Existing cold reload,
OTP focus/reload, denied/ambiguous contexts, logout retry and mobile/axe run too.

## Rohan acceptance

Use matching Fleet/API revisions and normal approved accounts. Enter an unsaved
vehicle or Driver form; switch to DevTools, another browser tab, email and another
app repeatedly. Expect no full initialization flash, draft loss, navigation reset
or unnecessary cache clear for the unchanged workspace. Cold reload still checks
identity. Verify pending OTP email/code continuity, expired/revoked session,
explicit logout and workspace/account replacement. A network outage must show
recoverable failure without old private authority or fabricated onboarding.
Record exact revisions/browser/device and redacted expected/actual results.
Real cross-app sign-in, physical app-switch behavior and hosted artifacts are
not certified by controlled local browser tests; hosting remains deferred to
13 December. Keep the independent QA card open until observed.
