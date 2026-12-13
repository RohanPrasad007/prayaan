# Fleet pending OTP regression — 11 December 2026

Implementation: [urgent Fleet card](https://trello.com/c/a0Jn9oBE). This repairs the unauthenticated focus regression introduced by PR #473; it does not disable identity revalidation.

## Behavior

Returning from an email tab/app triggers AuthProvider's normal focus restoration. When Better Auth returns no signed-in person, the repository clears old authenticated snapshots, preferences, tokens and private navigation drafts, then restores only a valid pending email and the email field of the `/verify-otp` hint. Arbitrary extra draft fields are discarded. The OTP component latches its nonempty target through transient background rerenders. Reload can recover the saved hint. A hint is never session authority; successful OTP verification still requires the matching authenticated person and canonical Fleet projection.

Explicit logout, mismatched actor and authenticated account replacement retain full cleanup. Resend, six-digit validation, duplicate-submit protection, scoped auth endpoints and transport generations remain in place. No env, dependency or database migration changes.

## Verification

Repository regressions cover repeated unauthenticated restoration with stale private data, all three email-hint sources, malformed navigation state, and explicit logout. The rendered OTP regression removes saved email after mounting, forces focus/timer rerenders and verifies the code still submits to the original email. Existing logout-failure and actor-race cases remain mandatory.

The production-build Chromium case uses actual Login, AuthProvider, Better Auth client and navigation code with controlled HTTP replies: send code, switch to another page, return/focus, reload, enter all six digits, and assert the real sign-in request contains the original email. It checks visible invalid-code feedback, retries successfully, resolves canonical Fleet identity and confirms the login-email hint is removed. It is not real SMTP acceptance. The complete Fleet identity browser suite also checks denied/ambiguous contexts, resolver retry, account replacement and failed logout/focus/retry.

Windows worktree dependency junctions initially failed Turbopack's root restriction and Webpack's cross-drive entry resolution before browser assertions. The verification uses an exact base-plus-patch source snapshot on the dependency drive with Webpack production compilation. Those failed setup attempts are not product test passes. Final checks pass: 469 Fleet tests across 72 files, Fleet typecheck/lint, production Webpack build, all seven Fleet identity Chromium journeys, 268 documentation files, env-template validation and diff checks. The first browser assertion used exact error text and missed the visible dismiss icon; the locator was corrected to inspect the alert and the complete seven-case run passed. Exact PR revisions and secret-scan outcome are recorded with the merge and Trello handoff.

## Independent Rohan acceptance

Use matching merged API/Fleet revisions and normal email OTP. Leave the Fleet verify page to read the mailbox; return repeatedly before submitting. The masked email and pending target must remain. Reload, enter the actual code, and confirm canonical Fleet identity after sign-in. Repeat resend after its countdown and an invalid-then-valid code. Check signed-out/expired accounts never recover private Fleet content from a saved email; explicit sign-out must clear pending login hints and private drafts. Keep simultaneous Vendor/Driver sessions usable. Record revision, browser/device and redacted evidence; never record OTPs, cookies or tokens. Hosted verification remains deferred to 13 December 2026.
