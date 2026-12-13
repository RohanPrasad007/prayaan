# Vendor multi-item RFQ verification — 12 December 2026

Implementation owner: Lakshay Goyal. [Original task](https://trello.com/c/9fsVsqP8).
Independent QA: Rohan Prasad. [Review card](https://trello.com/c/jPU6snKU).
See the [workflow and boundaries](../architecture/vendor-multi-item-rfqs.md).

## Local verification

All 617 Vendor tests across 91 suites pass. Both new production-build Chromium
journeys pass, including the selected mobile dialog accessibility check.

Component/service coverage includes every mixed-unit item, exact paise rounding,
large totals, full/partial comparison, malformed/missing/duplicate/foreign lines,
over-quantity and precision rejection, selected seller identity, buyer/non-seller
denial, rejected submission and explicit retry, duplicate clicks, stale account
completion, keyboard list navigation and expired-quote award restrictions.

MSW exercises the actual API adapter, including full-item POST serialization and
an unknown network result: retry keeps the original key and validity timestamp.
Existing one-item service/UI and RFQ booking regressions remain in the suite.

The separate production-build Chromium specification
`tests/e2e/web/vendor-multi-rfq.spec.ts` verifies both roles:

- Mobile Seller opens full detail, enters KG/LITRE prices, reviews ₹2.83 from
  independently rounded ₹2.53 and ₹0.30 lines, receives a controlled rejection,
  retries deliberately and sees server-confirmed completion/readback. The dialog
  passes selected WCAG A/AA checks and has no whole-page horizontal overflow.
- Buyer sees every line and exact total, lacks Seller submission controls,
  awards the exact quote ID and sees authoritative refreshed status. A generic
  request offers no unsupported listing-linked conversion.

Both browser journeys pass. Routes are controlled fixtures; they do not contact
the live database or establish hosted acceptance. No migration/env/dependency
change is required.

## Rohan independent acceptance

Use matching API/Vendor revisions with authorized Buyer and Seller accounts.
For a controlled multi-item request use the existing authenticated API
`POST /api/v1/rfqs` with 2+ items, then `POST /api/v1/rfqs/:id/publish`.
Use only approved test business/listing IDs. The current browser creation dialog
still authors one item; never modify database rows directly to create this fixture.

1. Open the request from the RFQ list using mouse and keyboard. Verify all item
   names, varieties/specifications, quantities and units on detail.
2. Quote every item with distinct units. Check price/quantity limits, four-place
   quantity precision, two-place price precision and paise rounding per line.
   Partial quantities must show a warning and lose full-request comparability.
3. Try typed pickup text without confirmation, then select a genuine saved gate.
   Verify only the confirmed location/version is submitted with the quote.
4. Reject a submission, retry deliberately and reload its actual quoted lines.
   Unknown outcomes require reconciliation; no duplicate automatic POST or
   invented successful receipt. Record the original/retry keys only in sanitized
   test logs, never authentication credentials.
5. Buyer compares full and partial supplier quotes, checks expiry, awards one and
   reloads its status. Seller cannot award; Buyer cannot quote its own request.
6. Switch business/account or sign out during a delayed submission. The new scope
   must not inherit old drafts, success messages, callbacks or private quotations.
7. Repeat a one-item RFQ. For conversion test all listing links, ownership,
   awarded status, real gate/receiver and existing-order reuse independently.

Record app/API commits and sanitized desktop/mobile screenshots with each result.
Hosted acceptance remains deferred to the 13 December release work while the
Vercel account gate is unresolved. Keep Rohan's QA card in Review until verified.
