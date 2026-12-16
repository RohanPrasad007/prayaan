# Vendor and Driver PR integration — 14 December 2026

This review brings the existing Vendor and Driver redesign stacks onto the current
Fleet baseline. Dependent PRs are merged into their parents before the parent is
merged into `main`; no branch protection or deployment gate is disabled.

## Scope

- Vendor: #610, #611, #612, #613, #614, #615, #616, #617 and #619 cover
  [Trade Chat](ux/trade-chat/verification.md), [Cart](ux/cart/verification.md),
  [Checkout](ux/checkout/verification.md), [Orders](ux/orders-list/verification.md),
  [Buyer details](ux/buyer-order-details/verification.md),
  [Seller pickup](ux/seller-order-details/verification.md),
  [delivery progress](ux/fulfilment/verification.md),
  [Buyer PIN](ux/buyer-pin/verification.md) and
  [financial summaries](ux/payments/verification.md).
- Driver: #621, #623, #624, #627, #628, #629, #630, #632, #634, #635,
  #636, #637 and #638 cover
  [entry/KYC](ux/driver-entry-kyc/verification.md),
  [Home](ux/driver-home/verification.md),
  [Shipments](ux/driver-shipments/verification.md),
  [trip console](ux/driver-trip-console/verification.md),
  [pooled route](ux/driver-pooled-route/verification.md),
  [pickup](ux/driver-pickup/verification.md),
  [inspection](ux/driver-inspection/verification.md),
  [quantities](ux/driver-pickup-quantities/verification.md),
  [corrections](ux/driver-corrections/verification.md),
  [delivery preparation](ux/driver-delivery-preparation/verification.md),
  [delivery PIN](ux/driver-delivery-pin/verification.md),
  [history/documents/alerts](ux/driver-history-documents-alerts/verification.md)
  and [incident/SOS](ux/driver-incident-sos/verification.md).

## Integration repairs

The Vendor branches predate workflow localization. Their functional/layout changes
are retained while restoring translation hooks in the actual scoped components.
New app-owned labels, actions and guidance use the bundled workflow namespace;
business names, messages, addresses, enum predicates and identifiers stay original.
New Hindi/Kannada copy is a machine-assisted draft requiring fluent review.
HTML entities from JSX are decoded before becoming message values, so headings
display an ampersand rather than literal `&amp;`.

Browser checks use the new Counter/Accept offer controls and open secondary records
through real disclosure controls before exercising their contained workflows.
Existing confirmation, exact money, revision guards and single-write assertions
remain in place.

The order API adds Buyer-scoped delivery-code timing and state, with `no-store`.
It returns neither the PIN nor its hash; Seller/other scopes do not receive that
projection. This uses existing handoff-code columns and requires no migration or
environment change.

## Local verification

- Vendor: full 121-file / 910-test suite plus two new catalog regression tests passed;
  typecheck, lint and production build passed.
- Driver: 75 test suites / 546 tests passed; typecheck, Expo lint and web export passed.
- API: 23 financial-scope route tests and typecheck passed.
- Shared localization: 13 tests passed; workflow and Driver source guards passed.
- Browser: all 33 selected production-build scenarios passed across the full run
  and focused rechecks (29 passed initially; four stale assertions were updated
  and all four passed again). Coverage includes desktop/mobile Trade Chat,
  staging/packing, bank attestation, contacts, split deliveries, exact-trip PIN
  recovery, payment consent/reconciliation and English/Hindi/Kannada presentation.
  The tests retain their controlled intercepted APIs; no live business writes.

These counts describe controlled local checks, not hosted/native certification.
The original per-screen verification documents retain their author-run evidence
and explicit limits; the combined checks above are the integration review.

## Independent acceptance

Vercel reports its account deployment block, so these merges do not establish
hosted deployment success. No Actions billing or repository protection changes
were made. Physical Android, real permissions/background recovery, screen-reader
and fluent review remain with Rohan. No real SOS, bank transfer, official e-way
bill, live delivery PIN or unrelated production write was performed.

The isolated pooling HTTP database fixture is not run against the shared database.
Its guard must remain enabled; existing unit/read-projection checks do not replace
that isolated database acceptance. A redesign's “10/10” target is not an achieved
usability score.
