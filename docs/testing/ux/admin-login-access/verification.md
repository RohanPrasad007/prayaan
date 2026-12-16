# Admin sign-in and denied access — 14 December 2026

Implementation: Lakshay. [Implementation card](https://trello.com/c/xfA1bEki).
Independent [Rohan QA](https://trello.com/c/sFKnOiUn) is in Review with the
Owner: Rohan label. Actual member assignment is pending: the requested BEFALL
profile is unavailable through this chat's browser connection. A label is not
proof of assignment or QA completion.

## Delivered behavior

Staff sign-in now separates email entry, email verification and server staff
authorization. The numeric OTP field is focused when the code stage opens,
supports one-time-code autofill and has nearby instructions. The selected email
is explicit; verifying it does not grant staff access. The original four-member
roster and Admin/Super Admin permissions remain unchanged.

The form prevents duplicate sends/verifications, locks account switching while
submitting and bounds requests to 30 seconds. Wrong-code and rate-limit errors
have actionable localized guidance and retain a stable diagnostic code. A 429
uses a bounded numeric Retry-After value, or a 60-second fallback. Send controls
and the submission handler enforce the current wait; the server remains the
rate-limit authority. A security challenge is still required whenever configured,
with separate waiting, completed and failed/expired guidance and retry. No real
challenge was bypassed or completed during local tests.

The pending email survives reload through the existing optional session hint;
OTP values are never saved. Explicitly choosing another email clears the old
email, code, error and challenge token. Ordinary language changes preserve drafts.
Unloading the screen retires late authentication responses.

The shell distinguishes access denial, service failure and expired sessions.
On denial it clears private staff state and reads only the authenticated user's
own email from the existing session endpoint. Missing identity is shown as
unavailable, never copied from the preceding staff account. The same-origin
proxy now allows **GET only** for `auth/get-session`, retaining cookie forwarding
and no-store behavior. This read grants no platform permission. A denied `/me`
response is handled by the shell instead of redirecting before the denial view
can render; access revocation from other platform requests still retires the
workspace. Switching account uses server sign-out. Failed revocation keeps the
workspace locally closed and offers retry.

The login and denial views use the existing shared controls, green/neutral theme,
48px primary actions and wrapping email text. New copy has EN/HI/KN key and
placeholder parity. Translations require independent fluent review.

No backend API contract, staff policy, dependency, database migration or required
environment variable changed. The proxy allowlist change is part of this client
implementation; existing Turnstile configuration remains authoritative.

## Verification and evidence

Typecheck, lint, Admin localization guard and all 30 shared/Admin i18n tests passed.
The seven focused production-build browser scenarios passed with an intercepted
challenge script and a synthetic public test key. They cover numeric/focused OTP,
account clearing, duplicate submit, wrong-code recovery, challenge expiry/reset,
rate-limit wait, denied/unknown identity, failed sign-out and session expiry. A
failed challenge script can be loaded again without reloading the page, losing
the typed email or sending a code. The broader Admin production-build run passed
all 100 selected scenarios. Five login scenarios overlap between those runs;
the two challenge-specific scenarios are additional controlled checks.

The initial broader run had 98 passes and two timing failures in existing Kannada
e-way tests; both passed in a focused recheck. Those tests now wait for the loaded
page heading before selecting a language, preserving their original authorization
and provenance assertions. The challenge-specific scenario is run separately
with the intercepted challenge; ordinary builds without a configured site key
do not claim coverage of that vendor integration.

All screenshots use controlled identities and no customer data. Login before
images use the login source at main `cd52b314` in the same local app scaffold;
after images use this implementation. Browser requests for the exercised auth
and staff flows are intercepted; these tests do not send real OTP emails, change
roster permissions or certify hosted authorization.

| View         | Desktop                           | Mobile                           |
| ------------ | --------------------------------- | -------------------------------- |
| Login before | [Before](before-desktop.png)      | [Before](before-mobile.png)      |
| Login after  | [After](after-desktop.png)        | [After](after-mobile.png)        |
| Denied after | [After](after-denied-desktop.png) | [After](after-denied-mobile.png) |
| OTP after    | —                                 | [After](after-otp-mobile.png)    |

Controlled views fit 1280 × 900 and 390 × 844 without horizontal overflow, with
keyboard input/focus checks. Real SMTP delivery, actual Turnstile, hosted
four-account acceptance, screen-reader/zoom usability and fluent review remain
on Rohan's QA card. Vercel previews remain subject to the existing account gate.
Neither the visual target nor local test results establish a 10/10 usability score.
