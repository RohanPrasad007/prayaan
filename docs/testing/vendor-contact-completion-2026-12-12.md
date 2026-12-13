# Vendor contact completion — 12 December 2026

[Implementation](https://trello.com/c/s6TveNpG) · [Rohan QA](https://trello.com/c/ir1S7rBS) · [Current contact architecture](../architecture/vendor-shipment-contacts.md)

## Completed scope

The card's original notes predate the existing Profile editors, per-booking receiver selector and Order/fulfilment contact editors. Those working surfaces were retained and verified. The current business-default endpoint is `/api/v1/businesses/:businessId/operation-contacts/:kind`, backed by `business_operation_contacts`; the old `contacts` path/table shorthand on the original card is historical.

Onboarding now requires an Indian mobile whose normalized value is `+91` followed by 10 digits beginning 6–9. Blank, malformed, nonmobile and non-Indian inputs are rejected before writes, both in the form and connected service. Normal formatting/prefixes accepted by the existing normalizer are canonicalized before submission. The form associates explicit help, retains invalid/error drafts and locks rapid concurrent submissions.

New Vendor setup initializes both private operational defaults with confirmed readback. Resume uses the authenticated selected active membership, saves only permitted Buyer/Delivery or Seller/Pickup kinds, reuses identical existing defaults and refuses to overwrite different ones. Partial saves/lost replies retry against that membership without another business creation. The login phone is never changed or described as newly verified.

Profile defaults affect future bookings only. Checkout still requires explicit receiver confirmation and supports per-booking overrides. Operational overrides retain optional phone and India/international formatting; the stricter setup requirement does not change existing booking contracts. Order/fulfilment edits remain party-owner scoped, version pinned and locked for delivered/cancelled history. Driver consumes the authorized consignment/stop snapshot; this task adds no guessed or public contact.

## Evidence

- Full Vendor suite: **571 tests across 84 files**, including required-phone UI/service rejection, normalized values, duplicate submit lock, Buyer-only/Seller-only resume, partial/lost response recovery and conflict preservation. Existing Profile editor, Checkout consent, service payload, adapters, tenant and booked-contact guards remain covered.
- Production Chromium: **7/7**, one worker, zero retries. The harness builds Vendor and Fleet. New journeys exercise Profile default save/readback, unchanged previously booked pickup, Seller pickup and Buyer delivery correction with exact versions, separate defaults, normalized India/international values, accessibility/mobile layout, and real form setup rejecting invalid phone before create then recovering a committed default after a lost reply. Existing Buyer checkout and fulfilment journeys also pass.
- A real mobile overflow from the long instruction-purpose native select on the same fulfilment page was found and fixed by bounding its width. The final browser check verifies no offscreen main content. A test assertion was scoped to its visible error to avoid Next.js's route announcer.
- Connected API: **6 tests across 4 files**, including private defaults, exact timestamp concurrency, mixed-Seller booking snapshots/receiver override, owner-only version-pinned correction, audit/history locks and pooled-stop projection. Synthetic tagged fixture rows are cleaned. The connected HTTP suite needs an explicit 60-second external-service test budget; its first run exceeded Vitest's default 5 seconds, then the complete four-file run passed in 6.43 seconds. No product timeout, authorization or business guard was weakened.
- Driver native contact/dialer tests: **6/6 across 2 suites**, with native linking mocked. Correct normalized numbers, missing-contact recovery and distinct pooled contacts are covered. No real call was placed.
- Vendor typecheck/lint, generated documentation links and staged Gitleaks pass. No API/schema/dependency/env changes or migrations; current encrypted env handoff remains valid.

## Acceptance boundary

Browser API replies are controlled fixtures. The connected fixture creates its controlled order/cargo and invokes real booking helpers/endpoints; it does not establish a real normal/negotiated purchase, user sign-in, issuer verification or live shipment. Mocked native dialing does not prove an installed Android device opens its dialer.

Rohan's assigned Review card covers matching Vendor/API/Driver versions, authorized real-account onboarding/Profile/Checkout/Order journeys, two businesses and account switches, distinct pooled stops, refresh/lost-response conflicts, locked history and opening the correct dialer number without placing a call. Keep actual contact details, OTPs, cookies and addresses out of reports. Independent QA stays Review/incomplete after implementation is Done.

Canonical database remains **vt-staging / tester / akshaytester5280@gmail.com / aqziacloliklfqxvtzjj**. Hosted acceptance remains the separate 13 December 2026 Vercel account gate.
