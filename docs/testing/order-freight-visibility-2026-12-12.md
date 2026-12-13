# Order freight visibility verification — 12 December 2026

[Policy](../architecture/order-freight-visibility.md),
[implementation](https://trello.com/c/U3f7X2Mx) and independent
[Rohan QA](https://trello.com/c/QpRYAcUq).

## Controlled evidence

Express HTTP route tests with mocked database/membership results verify seller
withheld/null freight and no private quote query, buyer unknown/estimated/accepted
positive/accepted zero, cancelled cargo, unchanged historical totals and payment
summary. Shared-policy tests verify mixed components, exact bigint paise, required
reconciliation, cancelled exclusions and upfront snapshot retirement while retaining
legacy behavior. SQL assertions retain source/supersession/proposal-expiry filters;
these are not a live-database expiry acceptance run.

Vendor adapter and shared component tests cover explicit states, conservative legacy
zero handling, unknown/null totals, same-order Buyer/Seller presentation, accepted
zero, refreshed estimates, malformed metadata and cancelled snapshots. Existing
LandedCost tests continue to cover missing/read-error and changed scope. Financial,
receipt and direct-bank regressions remain included in the full suites.

Production-build Chromium uses controlled authenticated API responses. The new
scenario switches seller to buyer, checks withheld, unknown, estimated zero, accepted
zero and all-cancelled presentation, verifies matching printable-summary labels and
checks narrow-screen accessibility. Existing multi-seller payment, exact receipt
selection/trip, direct-bank consent, seller fulfilment and checkout flows also run.
No freight acceptance/payment mutation is sent by the new presentation scenario.

## Results and boundaries

Passed 697 Vendor tests across 97 files and 483 API unit tests across 85 files,
including 27 focused financial-scope/freight-policy cases. All 16 production-build
Chromium scenarios pass. Vendor and API builds, affected typechecks, Vendor lint,
OpenAPI/generated contracts (335 operations, 148 typed bodies, 323 typed responses),
docs covering 319 Markdown files and environment/dependency checks accompany the PR. Final secret scans and
the merged revision are recorded on Trello. Initial legacy accepted-price fixtures were updated to supply explicit
accepted state; old numeric freight alone deliberately stays unknown. Failed initial
runs are not acceptance evidence.

No new connected-database financial acceptance run or real account/Driver/SMTP/bank
acceptance is claimed from controlled fixtures. The sole database target remains
canonical `vt-staging` in `tester`; this task does not migrate or edit its data.
No environment/dependency changes, tariff edits, accepted snapshot rewrite or real
payment. Independent Rohan QA stays Review/incomplete; Vercel hosted activation
retains the deferred 13 December gate.
