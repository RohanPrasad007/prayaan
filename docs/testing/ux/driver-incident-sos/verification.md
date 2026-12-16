# Driver incident and SOS — card 432

Branch `rohan/432-driver-incident-sos`, stacked on History/Documents/Alerts PR 637.

Emergency dialer actions remain immediate and separate from the confirmed Fleet-alert action. Optional trip map/context moves below urgent controls. SOS now has persistent failure feedback, a synchronous send lock, Driver/trip state reset, and strict dated server-receipt/recipient validation. Existing stable retry key/body is retained. GPS age is explicit: stale/future/simulated/invalid fixes are not called current or sent as fresh; missing GPS never prevents sending the alert. No emergency number or dispatch policy was changed and no responder dispatch is promised.

Incident reporting no longer substitutes another active/history trip when an explicit selected trip fails. Categories expose radio state, only the selected category expands explanation, descriptions remain editable drafts on error, photo progress distinguishes attachment/upload, and photos must be server-confirmed before creating the report. Confirmed uploads are reused on retry through the existing measurement-session cache. Successful/queued reports show a persistent receipt with no duplicate submit button. Details treat only confirmed sync as server receipt and return to the exact linked trip. Driver/trip changes reset private state.

## Verification

- PASS: full Driver suite, 75 suites / 546 tests. Final focused check after account-send guards: 2 suites / 7 tests. Driver typecheck, lint and production Expo web export pass.
- PASS: mocked dialer opens without Fleet POST; failed Fleet alert retains visible feedback and retries identical key/body; no-GPS alert remains possible; a different trip clears previous SOS receipt.
- PASS: explicit missing incident trip does not load another active/history trip; pending photo confirmation refuses report and preserves description; retry with confirmed upload records one incident and replaces submit with saved summary.
- PASS: fresh/stale/future/simulated/invalid GPS classification and strict receipt shape; existing repository incident queue/idempotency and history tests remain passing.
- NOT RUN: real dialer, real SOS alert/notification, authenticated native E2E, before/after screenshots, Android GPS/keyboard/screen reader and fluent Hindi/Kannada review. Tests use mocks only; no live emergency calls or alerts were triggered. No 10/10 certification.

## Manual acceptance (use a safe test environment)

1. Confirm emergency dialer controls are visible before optional map details. Opening a dialer must not submit a Fleet alert or claim a call was placed.
2. Confirm the Fleet alert dialog intentionally, with test recipients. Check sending, network failure and visible recovery; retry the same request, preserving idempotency. A server receipt is not proof that a person read it.
3. Test fresh, stale and unavailable GPS. Only a valid fresh real position is included; no position does not block the alert. Check displayed age and optional context.
4. Open incident reporting for an exact trip; deny that trip and verify no other trip is substituted. Enter description and optional photos. Pending/failed photo upload preserves draft and cannot produce text-only success silently.
5. Retry after upload succeeds. A saved/queued summary replaces Submit, with the correct status/Sync Queue action. Unknown/nonconfirmed state must not be labelled synced.
6. Change Driver or trip while reads/dialogs are pending. Old receipt/draft must not carry into the new scope. Incident details return to their linked trip.
