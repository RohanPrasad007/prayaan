# Buyer delivery selection verification � 12 December 2026

**Receipt policy superseded:** [ADR 0019](../decisions/0019-buyer-pin-final-receipt.md) makes successful Buyer PIN verification final carrier receipt. Separate email/sign-off statements below describe the earlier tested contract. Preserve these dated results as history; use [current verification](delivery-pin-final-receipt-2026-12-13.md) for rollout.

[Implementation](https://trello.com/c/n8EjF45g) and
[operation policy](../architecture/buyer-delivery-selection.md).
Independent [Rohan acceptance](https://trello.com/c/fFjdMS2u) stays Review/incomplete.

## Controlled coverage

New component tests cover two pending deliveries on the same trip with different
readiness, sole-delivery selection, explicit choice, request resource identity,
refresh/reorder preserving typed input, double submission, completion/cancellation,
version/trip/assignment invalidation, explicit reselection, account/business/order
switches, late replies, uncertain readback and retry, expiry clearing input, and
revoked handoff verification during asynchronous email verification. Shared receipt
and order-page suites remain included.

Production-build Chromium coverage uses controlled authenticated API responses.
The multi-delivery scenario has different current trips, a blocked first load and
a ready second load. Keyboard selection, challenge/verify/confirmation request
identity, retained code after reorder, mobile width and serious/critical Axe checks
pass. Completion leaves the remaining delivery unselected with an explanation.
Existing exact-trip missing/ambiguous/history/reassignment, seller-managed receipt,
carrier code, contacts, checkout and bank-consent scenarios remain covered.

## Verification results and limits

Vendor typecheck and lint pass. The final Vendor suite passes 667 tests across
95 files. All 14 production-build Chromium scenarios pass, including the new
multi-delivery selector and retained exact-trip cases. Documentation link,
environment-template and dependency consistency checks accompany the PR. Initial runs
found test typing and React ref-lint errors that were corrected before final
verification. One existing authentication background-refresh assertion failed in
an early parallel full run; the subsequent full suite passed without auth-source
changes. Failed runs are not acceptance evidence.

No migration/env/dependency changes; no real participant data edits. This task
changes the client selector and shared private operation lifecycle; the preceding
exact-trip task separately verified canonical synthetic HTTP/RLS association and
outsider rejection. This task's mocked browser API is not a new connected-database
or real-account acceptance run. Real Driver, SMTP and independent signed-in checks
belong to Rohan's QA; hosted activation retains the deferred 13 December gate.
