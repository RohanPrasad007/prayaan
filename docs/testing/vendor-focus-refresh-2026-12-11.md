# Vendor focus and active-request regression — 11 December 2026

**12 December update:** [session read budgets and focus recovery](../architecture/session-read-budgets.md) add per-app server buckets, five-second completed-focus coalescing and bounded 429 retry. Private authority fails closed; a 429 can retain mounted drafts hidden/inert until fresh validation, while genuine identity/access loss still clears them. Earlier dated test totals below are historical.

Implementation: [Vendor P0](https://trello.com/c/W0U9ZvVa). Independent [Rohan QA](https://trello.com/c/JyxfnT24) remains in Review. The implementation card is kept In Progress until Lakshay requests closure.

## Change and boundaries

Previously every focus check called `retireVendorRequests()` and `setResolving(true)` before reading identity. This hid/inerted private content and invalidated active requests, even with unchanged authority. Children were retained by this provider; this was not evidence of unconditional unmounting on every focus.

Cold resolution, explicit selection and auth changes remain separate from visible-page background checks. Ordinary background checks keep the current view, form state, Query cache, validated business and request generation. Concurrent focus/visibility events coalesce. The stable authorization key includes actor, context state, selected business, capability/choice sets and Vendor membership role/status/capabilities, excluding display metadata/timestamps. True boundaries remount the whole private subtree and retire old transport results, including same-actor/business permission changes.

The intentional failure policy remains fail closed, including transient network/429 errors: no cached identity is promoted after failed validation. Explicit retry is available. A focus-driven retry without validated authority uses the blocking path until it succeeds. Known anonymous checks preserve the OTP page and do not retire pending OTP work. A 30-second `getMe` deadline rejects stalled checks; late replies cannot save identity or start the next read. This is not a claim that an already-started network read was physically aborted.

No database, API contract, environment/dependency, hosting, private cookie namespace or commercial idempotency-policy change. No auto write replay. Uncertain outcomes still require authoritative server reconciliation with the existing action/key.

## Passed verification

- **519 Vendor tests across 84 files**, including 29 provider/service checks. Added active-mutation/idempotency/cache preservation, capability/role/membership/business boundaries, metadata/order stability, failed-validation retry gating, known-anonymous OTP state, slow-check/logout races, explicit selection superseding an old background result, and timeout/late-reply recovery.
- **11 production Chromium journeys** across Vendor identity, negotiation and fulfilment: real profile form stays visible during slow/coalesced focus checks; a held profile PATCH succeeds once across focus; denied membership hides the previous view; failed background validation and slow retry remain private. Negotiation counter rejection/retry, staged cargo, seller-managed carriage and bank-credit confirmation regressions also pass.
- Vendor typecheck and ESLint pass. The browser runner builds Vendor and Fleet in production mode. Documentation links/placement and Gitleaks are checked before merge.

The provider mutation test uses the real JSON client and a held controlled response with an existing idempotency key. The browser profile-write scenario proves one actual form request, not a commercial bank transfer. Browser auth/API responses are controlled fixtures, not real staff/account cookies or Android evidence. No claim of testing every hosted business journey follows from these results.

## Rohan repeat

Use matching code with real authorized test accounts. Check dashboard, listing editor, checkout, negotiation and order forms during tab/app/DevTools switching and active requests. Confirm no full resolution blocker, draft loss, false `VENDOR_SESSION_CHANGED` or duplicate write for unchanged authority. Preserve the pending OTP email/fields during mailbox return. Verify cold reload, offline/429/401 retry, 30-second timeout, revoked membership/capability, business/account change and logout races. Record revision, device/browser, steps and redacted evidence in the QA card.

Hosted/device acceptance remains separate and deferred to **13 December 2026** while Vercel account deployment access is blocked. The existing [Fleet focus fix](fleet-focus-refresh-2026-12-11.md) remains a separate task; no equivalent Admin/Driver global reset has been established by this work.
