# Split consignment delivery implementation

Status: implementation/local verification complete in [PR528](https://github.com/LaKsHaY5280/vt/pull/528); canonical migration193 applied and restricted runtime preflight passed. [Intake card](https://trello.com/c/lDpNvPDm). This plan does not establish release or acceptance.

## Approved decisions — 12 December 2026

Lakshay approved one Buyer at every drop, with all gates and quantities approved before pickup, a separate receipt at each drop and parent completion only after the final drop. He also approved finalizing split plans **before advance payment**, so the complete road route is quoted and the Buyer approves the full price. Paid orders retain their booked plan. Different Buyers and after-handover rerouting require a separate policy.

## Work and verification

- Complete: exact decimal item/weight/package allocations and actual-remaining arithmetic; complete explicit parent allocation without invented residuals.
- Complete: immutable versioned plans, current Buyer-owned gates, per-drop measurements/evidence/receipts, restricted runtime RLS, signed-history guards and separate final Buyer email confirmation.
- Complete: Buyer plan approval/removal and private proof/receipt controls; all-leg road freight and ETA, price invalidation and rejection of paid/bank-instructed/booked edits. Interrupted identical approval retains the original key/body.
- Complete: Fleet dispatch/corrected-route allocation identities and partial-drop projection; whole-parent capacity remains reserved until final drop. Fleet actuals and explicit server-computed shortage accounting are visible in assignment detail.
- Complete: Driver current-stop quantities, evidence, online receipts, actual loaded/unloaded/remaining summary, auditable pre-handover correction and per-allocation durable replay/conflict recovery.
- Complete locally: fresh isolated migration193 after migrations190–192; four production-authorization HTTP/RLS journeys through final sign-off/e-POD/PDF, including short loading, explicit shortage and four gates; existing whole-drop pooling regression, full frontend suites, builds/export and desktop/mobile browser checks. See [evidence](../testing/split-delivery-2026-12-12.md) for exact results and limitations.
- Complete: [PR528](https://github.com/LaKsHaY5280/vt/pull/528), contracts/docs/secret checks and guarded canonical migration193 application with restricted-runtime/RLS verification. Applied migration history is never rewritten.
- Independent acceptance: [Rohan QA](https://trello.com/c/q2JEHUm9) is actually assigned to Rohan and remains incomplete in Review. Real Android capture/offline recovery, inbox and hosted evidence remain his separate acceptance work; hosted activation is deferred to 13 December.

Only `vt-staging` in `tester` under `akshaytester5280@gmail.com` (`aqziacloliklfqxvtzjj`) is the shared database target. Schema/runtime changes must be validated against an isolated database before applying a forward migration; do not rewrite applied history or bypass permissions.
