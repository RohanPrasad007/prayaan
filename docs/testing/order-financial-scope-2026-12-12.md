# Order financial scope verification — 12 December 2026

[Policy](../architecture/order-financial-scope.md),
[implementation](https://trello.com/c/qlc8GONa) and independent
[Rohan acceptance](https://trello.com/c/o5N4MVcg).

## Local evidence

API route tests run through Express HTTP with controlled query/membership results.
They cover selected seller projection even for a dual buyer/seller account,
whole-order buyer view, no seller payment-history query, optional legacy scope,
public-reference lookup, foreign/nonparticipant/invalid business and outsider
rejection, plus selected-business list filters. Pure financial cases cover no
receipt, zero receipt, both successful simulation receipts, failed/created/non-demo
records, exact paise/bigint, overlarge/duplicate receipts and inconsistent schedules.

Vendor adapter/component tests cover stripped legacy seller receipts, unavailable
summary, exact server readback, zero/paid state, summary/order mismatch, scope
captured before a delayed reply and reconciliation. Cards, detail and printable
summary use the same financial component. Actual-buyer UI gates hide simulated
balance writes for seller, unknown, direct-bank/no-demo-advance and inconsistent
state; rapid double click sends one simulation action and refreshes current state.

Production-build Chromium uses controlled authenticated API responses. Its
multi-seller financial case verifies seller-only goods, absent buyer reference,
no seller balance action, printable summary, selected business on requests,
whole-order buyer remaining, explicit simulation button, mobile and Axe checks.
Existing direct-bank consent, seller-managed receipt, carrier pickup, buyer email,
exact-trip, contact and checkout scenarios remain included. No payment write or
real transfer is performed by the financial browser scenario.

## Results and limits

Passed 685 Vendor tests across 96 files and 473 API unit tests across 84 files,
including 17 focused HTTP/monetary scope cases. All 15 production-build Chromium
scenarios passed, including the new financial case and existing direct-bank/receipt
journeys. API and Vendor builds, affected typechecks, Vendor lint, OpenAPI checks
(335 operations, 148 typed request bodies, 323 typed responses), generated client
consistency, docs317 and environment/dependency checks pass. Final staged and merged
secret scans and the merge revision are recorded on Trello.
Initial fixture/mock, missing-schema test expectations and test-only type errors
were corrected before final runs. Failed runs are not acceptance evidence.

This task uses controlled HTTP query fixtures and browser API responses, not a new
connected-database/real-account financial acceptance run. Existing canonical
`vt-staging` in `tester` remains the sole target; no database migration, actual
participant record edits, receipt reallocation, environment or dependency changes.
Real bank acceptance is unavailable. Rohan's independent matching-build QA remains
Review/incomplete, and hosted activation retains the deferred 13 December gate.
