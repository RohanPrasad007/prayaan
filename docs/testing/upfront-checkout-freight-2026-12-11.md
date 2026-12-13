# Upfront checkout freight verification — 11 December 2026

**Subsequent shared rollout,11December:** canonical migrations167–171 are now applied with an explicit reviewed external-source exception. [Current rollout and installed-schema evidence](../operations/migration-rollout-2026-12-11.md) supersedes pending-schema statements in the original test snapshot below. Historical rollback tests remain historical; Android/hosted/independent acceptance is not implied.

Implementation: https://trello.com/c/veZB19VL. [PR #444](https://github.com/LaKsHaY5280/vt/pull/444) merged at `4c3628977edc61d12f441c3587f742fc3faf8005`; its tested branch revision was `c8de0a4f8d341e357bab1d63a20f855d1bcafc72`. The remote merge, equivalent code tree and clean local main were verified. The [architecture/contract](../architecture/upfront-checkout-freight.md) explains the API flow, compatibility and rollout gates. Final documentation was reviewed against that merged revision; independent Rohan QA and Lakshay's Done approval remain separate.

## Observed local checks

- `npm run test:api:unit`: **308 tests / 53 files passed**, including eleven provider/packing preview cases, thirteen explicit-consent/quote cases and legacy/new schedule arithmetic. Providers are controlled in these tests.
- `listing-packing-http-db.test.ts`: **one real HTTP/PostgreSQL runtime-RLS workflow passed**, using controlled road routing and applying migrations 168/169 only inside a transaction that rolls back all DDL/data. It covers authorized private preview and zero preview orders; outsider denial; standard/offer/RFQ packing v1 and estimates; provider failure without an order; negotiated prices; archived defaults blocking checkout and offer acceptance; missing/stale consent, wrong total, expiry and duplicate payment; exact 20%-of-total simulated advance; atomic quote acceptance and OPEN release; immediate Fleet discovery and another account's 403; packing adjustment invalidation/recalculation; post-advance reprice/reapproval with original receipt preserved; conversion replay.
- `npm run typecheck`: all seven workspaces passed.
- `npm run build:api`: passed.
- OpenAPI/client generation and `openapi:check`: passed, **319 operations / 143 typed request bodies / 308 typed responses**, two existing operations without reference rows. Shared Zod validates preview input/output and simulated payment input; new-schedule consent is conditionally required at runtime.
- `docs:check`: 212 Markdown files passed. `git diff --check` and staged/commit Gitleaks passed with redacted output. The required pre-commit formatter ran successfully. GitHub reported no review threads; four nonrequired Vercel checks report the existing account deployment block. No protection was changed to merge.

The controlled fixture observed standard goods `12500`, freight `18750`, total `31250`, advance `6250` minor units. Negotiated goods `900` plus tariff minimum `15000` yields total `15900` and advance `3180`. A packing change invalidated the standard quote; repricing selected the cheapest fitting tariff tier (`25000`), total `37500`, advance `7500`. These are fixture assertions, not commercial promises. Post-advance quote history preserves the recorded `3180` receipt.

## Limits and release gates

A later read-only probe found [an extra external applied migration absent from git](../operations/migration-gap-2026-12-11.md). “At migration 166” below denotes the known canonical prefix; it does not certify an otherwise clean ledger. No shared migration was performed by the rollback tests, and the missing function/schedule column still block matching local runtime acceptance.

No hosted deployment, live routing quota use, shared migration, real bank transfer, official bill or new paid resource was performed. The canonical shared VT project remains `aqziacloliklfqxvtzjj` / `vt-staging` / `tester` under `akshaytester5280@gmail.com`, at migration 166. Pending 167/168/169 and matching Vendor listing/checkout clients require coordinated release; hosted verification remains deferred to 13 December.

Older broad smoke/browser fixtures and checkout clients need the explicit packing, real gate and new consent contract before they establish acceptance; they were not certified by this API run. Matching Vendor UI is separate. Simulated receipts never prove bank settlement; the manual payee-confirmed workflow is preserved. Actual cargo readiness, capacity/fit, documents and pickup/loading remain separate gates. Rohan's independent QA requires the same migrated/build revision and concrete evidence; these local checks do not mark it accepted.
