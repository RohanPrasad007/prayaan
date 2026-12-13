# Inline Seller pickup verification — 12 December 2026

Source: [single-page pickup card](https://trello.com/c/bwHWuiqX). Policy: [inline pickup and server timing](../architecture/vendor-inline-pickup.md).

## Coverage and evidence limits

- API HTTP tests verify separate prerequisites and non-secret timing, successful issuance timestamps, reload cooldown/structured 429 with one insert, unique current trip/assignment, ambiguity and missing assignment denial, unrelated-business refusal before challenge reads, terminal states and expiry/verified/revoked/replaced-Driver classification.
- Vendor tests cover one inline panel and no preparation detour; actual capability/business identity independent of display mode; double click; local secret exclusion from Query cache; reload without a secret or automatic write; lost reply reconciliation; delayed old-business response retirement; two independent cargo controls; terminal states; invalid timing and browser clock skew. Existing profile confirmation, packing correction, Buyer receipts and seller-managed delivery suites remain required.
- Production-build browser fixtures exercise measured and profile readiness, persistent packing/readiness steps, capacity blocker correction with the same action key, explicit PIN issuance, server cooldown on reload, expiry/reissue, useful old fulfilment anchors, keyboard, narrow mobile and Axe. Existing financial, receipt, contact and assignment journeys remain in the run.

Initial browser checks found narrow-screen Order Details header overflow, fixed by wrapping its actions. The saved packing summary was made a named region and retained as the first step after readiness. Initial failed runs are not final acceptance evidence.

No actual business shipment, packing plan, freight, vehicle measurement or user record was repaired. No migration, environment or dependency change. These HTTP/database mocks and browser API fixtures are not a new real-account/Driver acceptance run. Rohan independently tests matching API/Vendor/Driver builds; hosted activation remains deferred to 13 December under the known Vercel account deployment block.

## Final verification and QA

Passed the final unchanged-source Vendor suite: 715 tests across 99 files. Passed 532 API unit tests across 88 files, including nine new Seller timing/issuance HTTP cases; 36 targeted pickup/clock/scope regressions and the packing/profile/readiness suites also passed. All 18 production-build Chromium fulfilment journeys passed, including explicit staging, retained packing, legacy anchors, private PIN reload, expiry/reissue, mobile/header overflow and Axe. Existing Buyer receipt, direct-bank, contact, assignment and financial journeys stayed green.

All seven workspace typechecks, a latest Vendor typecheck after final presentation changes, API build, Fleet/Vendor production builds, Vendor lint, OpenAPI/generated contracts, 323-document link check and environment/dependency consistency passed. Staged/commit secret scanning is recorded with the PR. Initial stale first-request assertions were corrected to inspect the actual proof write after the new packing read; failed initial runs are not acceptance evidence.

[Rohan's independent QA](https://trello.com/c/rIR4mb7X) is actually assigned to him with Owner/Vendor/API/Quality labels and remains Review/incomplete. Release API before paired Vendor. No migration, environment/dependency change or new connected-database/real-account/Driver/SMTP acceptance is claimed.
