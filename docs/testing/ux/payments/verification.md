# Payments and financial summary — card 406

Branch: `rohan/406-clear-order-financials`, stacked on card 405 / PR 617.

## Changes

Current goods, accepted freight and accepted landed total have a separate price card. Demo advance/balance receipts and simulation remaining have their own group. Historical order total, original demo schedule and receipt references remain available in disclosures; the printable summary opens these records by default. Missing authoritative amounts render Unavailable, not an aggregate fallback or zero. Malformed minor units do not crash formatting; large amounts retain exact paise through BigInt.

The existing shared advance review dialog still requires method selection and explicit consent. It now groups reviewed amounts, uses the order reference/Buyer name from Order Details, and wraps long confirmation actions on mobile. Direct-bank records show Seller/destination first and clearly distinguish payer claims from payee-confirmed credit. Bank/payment permissions, APIs, idempotency, retries, consent fingerprints and payment policy are unchanged. No packages or database changes.

## Verification

- PASS: complete Vendor suite, 117 files / 881 tests.
- PASS: final six-file financial/dialog/bank/Order Details focus, 78 tests; final method-dialog/carrier retry checks after mobile wrapping fix, 25 tests.
- PASS: Vendor typecheck and lint, plus git diff --check.
- PASS: existing method tests exercise UPI/NEFT/RTGS, cancel, changed terms/account scope, duplicate clicks, uncertain original-request retry and confirmed receipt readback.
- PASS: added missing-authoritative-price, malformed minor units, repriced estimated freight versus historical total, exact large paise and expanded print-history regression coverage. Existing bank tests retain owner/party scoping, beneficiary/claim/confirmed-credit and timeout/retry checks.
- PASS: actual Next dev navigation through Orders, Fulfilment and Order Details using read-only synthetic fixtures at 1280px desktop and 390px mobile. No real-account data or payment writes used.
- PASS: estimated freight retires the accepted total; historical/demo figures stay separate. Advance dialog method selection and cancel issue no writes and return focus to the trigger. Final dialog has no horizontal overflow with RTGS selected; primary action wraps to 56px height and other buttons meet 44px. A wrapping bug found in this browser check was corrected before delivery.
- PASS: direct-bank empty state remains separate from demo receipt, with Seller/destination visible and instructions blocked until existing consent checks pass. Browser recorded zero non-GET requests.
- NOT RUN: real bank transfer/credit, real-account payment submission, physical device screen reader, printed paper output, or formal usability certification. Payment submissions are covered by mocked service/component tests, not real funds.

## Evidence

Before desktop/mobile, after desktop/mobile, estimated freight, advance mobile and scrolled actions, and bank-record mobile screenshots are in this directory. Fixtures are illustrative and are not records of real payment or receipt.

## Manual acceptance

1. Open a Buyer order with accepted freight. Check goods, accepted freight/total, demo receipts and remaining amount in their distinct groups.
2. Open historical schedule and receipt references. Open printable summary: those records should be expanded. Neither history nor demo records imply bank credit.
3. Refresh an order with estimated/missing freight or missing totals: accepted total stays Unavailable; never use unknown as zero. Confirm Seller/business switch does not expose Buyer payment records.
4. Open the advance dialog in checkout and Order Details. Select each method, cancel, reopen, and change terms: require fresh explicit consent. Simulate only in a designated test environment; do not repeat an uncertain request with a new key.
5. At mobile width choose RTGS and scroll to the actions. No horizontal scrolling or clipped confirmation button; cancel restores focus.
6. Check bank records independently: a payer claim remains a claim until the authorized payee confirms credit. Demo advance must not fabricate bank settlement.
