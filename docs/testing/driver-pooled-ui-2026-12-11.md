# Pooled Route design-system verification — 11 December 2026

Implementation: [Pooled Route UI](https://trello.com/c/xfhhOxzJ).

The entire pooled screen uses existing native level-2 `Card` headers,
semantic `Badge` statuses and Work Sans/Space Grotesk/monospace tokens. Buyer
handover, verified receipts, stop timeline and next pickup/drop remain distinct.
Both codes use shared six-box `OTPInput`. Its optional `disabled` prop blocks
every box and change handler; the original accessibility label stays on the
first box, with numbered labels on the other five. Existing callers retain
their default labels and editing behavior.

Receiver input stays disabled without a selection, complete receipt readiness
or saved proof, and during requests. Seller input locks while busy. Selection,
auto-selection, code-to-consignment binding, polling, routes, receipt state,
API bodies/keys and backend gates are unchanged. No payment/variance approval
or new policy is inferred from the design update.

## Local evidence

- Full Driver Jest: 319 tests across 51 suites passed.
- Focused pooled screen/shared OTP: 18 cases passed with actual native Card,
  Badge and OTP components. Cases cover one/two receivers, selection changes,
  retained code, missing proof/readiness, backend rejection, accepted receipt
  after failed refresh and independent buyer sign-off.
- New cases verify six seller boxes, original label, exact existing OTP
  request/key, busy editing lock and disabled shared input rejecting changes.
- Driver TypeScript passes; lint has zero errors and 197 existing warnings.
  No schema, environment or dependency change.

## Rohan independent acceptance

These checks are not Android keyboard/layout or real inbox acceptance. Use
matching installed/API revisions and record narrow-phone/large-font screenshots
for all card groups, NEXT/COMPLETED/LATER/VERIFIED, six-box typing/backspace,
original input labels, busy locks and error text. Run the supported two-whole-
consignment journey with separate Seller pickup and Buyer receipt codes.
Confirm no receipt input before saved quantities/photos, no code carried to a
different order, no repeated upload after accepted receipt, and unchanged
navigation, refresh, GPS and rejection behavior. Hosted checks remain deferred
to 13 December 2026.
