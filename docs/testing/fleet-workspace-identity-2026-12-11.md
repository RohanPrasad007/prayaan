# Fleet workspace identity — 11 December 2026

Implementation: [verified workspace card](https://trello.com/c/vSCcvvBa). [Design and boundary](../architecture/fleet-workspace-identity.md). The scoped sign-in/logout companion remains separate.

## Recorded local checks

- All 429 Fleet tests across 67 files pass. Explicit authoritative-projection fixtures replace membership-only assumptions. New tests cover validated app/actor/capability/state shapes, actor-scoped hints, ambiguous/denied/zero outcomes, resolver outages, the actual Header and protected route, one-time choice, delayed account replacement, private profile response rejection and onboarding readback.
- Eight production-build Chromium checks pass: five new identity journeys, confirmed anonymous auth denial, and both existing operating-area cases. They exercise cold restore/reload, API business IDs, authorized ambiguity selection, denied access, outage/retry, account replacement, mobile ambiguity and serious/critical axe checks. Browser API replies are controlled fixtures, not real OTP/sign-in evidence.
- Fleet typecheck and lint pass with zero warnings/errors. The browser runner builds Fleet and Vendor production artifacts successfully. Documentation links and source commands are checked centrally.

No new API endpoint, migration, dependency or environment variable is introduced. The client consumes the existing main app-context contract. Legacy preference keys are not renamed into authority; per-actor preference hints are independently revalidated. Existing installed Android identifiers are unaffected.

## Rohan acceptance

Use matching merged client/API revisions and normal Fleet sign-out/sign-in. Do not edit localStorage as the normal user workflow. Actual sign-in/device/hosted evidence must be recorded independently; Vercel hosted verification remains deferred to 13 December 2026.

1. Use an account whose membership array has Vendor first and Fleet second. Sign in, reload a protected deep link and check **Fleet · actual Fleet name**. Reorder memberships: the selected context and every Fleet business API ID must remain correct.
2. With two eligible Fleet businesses and no valid remembered choice, verify a one-time authorized choice screen. Choose one, reload, and verify the API revalidates that choice. There must be no permanent cross-app or same-app switcher invented by this implementation.
3. Use zero eligible Fleet contexts, revoked/inactive Fleet membership and missing FLEET_OPERATOR capability. Only the explicit ONBOARDING_REQUIRED state offers registration. ACCESS_DENIED gives access guidance and does not create a company.
4. Disconnect/fail the context read. Confirm retry guidance, no stale Header/private profile and no false onboarding or successful redirect. Restore the connection and retry.
5. Switch normally from account A to B, including when an identity/profile/business read is delayed. Confirm old responses cannot restore A's Header or private data, even when both accounts belong to the same business. Check account/context-specific Query state is cleared.
6. Return focus to an existing Fleet tab after an account change. It must revalidate before showing protected content. Verify a pending/failed sign-out does not silently restore the old account on focus; explicit retry/re-authentication is required.
7. Register a controlled business only when onboarding is authorized. Confirm the created ID is followed by server context readback; a refresh failure must not append a fabricated business to the session or invite duplicate registration.
8. Check profile, dashboard, vehicles/drivers, assignments, notifications and subscription/billing all use that one resolved Fleet ID. Private profile/metrics reads must reject actor/workspace changes before returning results.
9. Record actual API/client SHAs, browser/account roles, steps and evidence without credentials or private documents. Full simultaneous Vendor/Driver/Fleet sign-in and logout acceptance belongs to the scoped-session companion; this slice cannot establish independence while Fleet still uses `/api/auth`.
