# Order assignment visibility verification — 12 December 2026

Source: [Vendor/API assignment task](https://trello.com/c/1wwJhdzm). Policy: [authoritative assignment visibility](../architecture/order-assignment-visibility.md).

## Coverage

- Shared API selection tests cover pending/acknowledged, missing and ID-only display, cancellation/replacement/rejection, completed/live separation, ambiguous/conflicting versions and invalid/foreign UUIDs. Exact cargo/trip projection keeps history separate.
- Vendor adapter/component tests use the real nested journey shape. They cover current plate/name, absent display, withheld Fleet phone, stale flat fields, seller declarations, conflicting history, exact order/cargo isolation and refresh disabling. Existing page/business/session boundary suites remain in the full run.
- The connected `order-journey-http-db.test.ts` uses disposable UUID-scoped users, businesses, lots/items, consignments, trips, vehicles, Drivers and assignments on the canonical `vt-staging` project in tester (`aqziacloliklfqxvtzjj`). It verifies exact current assignments for two cargo/trips despite replaced history; buyer and exact-seller HTTP views; unrelated/no-actor function denial; private Driver roster denial; ambiguous trip/tracking refusal. It removes only its own fixtures. No saved business shipment or measured vehicle record is repaired.
- Production-build Chromium exercises pending → ID-only → acknowledged → retired → ambiguous → unassigned → completed refreshes. Stale flattened data, historical Driver/plate, Fleet-private list reads and fabricated phone must stay absent. Narrow mobile layout is checked with Axe.

## Rollout and independent QA

Migration `20261212018700_order_assignment_display.sql` is applied to canonical vt-staging. Initial apply rolled back because its grant used a retired role; the unapplied migration was corrected to the current `prayaan_api` role before successful application. Initial connected fixture omissions (seller order items and valid listing status) and the ambiguous client normalization assertion were corrected; initial failed runs are not acceptance evidence.

Release API after the migration, then paired Vendor. No environment/dependency changes. Hosted verification remains deferred to 13 December 2026 under the known Vercel account deployment block. Rohan must independently compare actual buyer/seller Fleet assignment readback, reassignment and business/account switching on matching builds; no real-account/Driver/SMTP acceptance is inferred from fixtures. [Rohan QA](https://trello.com/c/96sK5hiH) is actually assigned to him with the Owner label and stays in Review until his evidence is recorded.

## Verification results

Passed 523 API unit tests across 87 files; connected HTTP/RLS fixture with function ACL, no-actor/outsider denial, exact seller isolation and private roster denial; all 17 production-build Chromium fulfilment scenarios, including assignment refresh and mobile Axe. Seven workspace typechecks, a further Vendor typecheck after duplicate-projection hardening, API build, Vendor lint, OpenAPI/generated contract verification (336 operations, 149 typed bodies, 324 typed responses), documentation links across 321 Markdown files, environment/dependency consistency and staged Gitleaks passed. Fleet/Vendor production builds are exercised by the browser runner; the API build passed separately.

The final unchanged-source Vendor run passed all 706 tests across 98 files. The focused assignment and delayed business-switch regressions also passed independently. An earlier full run overlapped the final guard edit and was repeated; initial harness errors and mixed-source runs are not final acceptance evidence.

Independent [Rohan QA](https://trello.com/c/96sK5hiH) remains Review/incomplete; implementation completion and hosted acceptance are separate.
