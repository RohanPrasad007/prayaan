# Fleet Freight Prices / Carrier Payments — card 418

Branch `rohan/418-fleet-freight-payments`, stacked after Assignment Details PR 641.

Freight Prices separates published demo tariff from accepted job prices and real bank records. A labelled, keyboard-focusable scroll region contains a semantic table with capacity kg/m³, ₹/km at full capacity and minimum ₹ columns. Existing detailed price/coverage explanation remains in a disclosure. Tariff loading, request failure, malformed/empty response, explicit retry and stale last-loaded snapshots are visible; no zero tariff is inferred and no accepted job price is written by this view.

Carrier Payments gives beneficiary setup and a clear path through Transport Requests to each shipment's bank instructions. Saved beneficiary details are masked and grouped; missing/saved state and owner-only version save remain separate from transfer/credit status. Instruction cards prioritize payment reference, amount and bank-status words. Technical payer/payee/version references remain in an audit disclosure. Existing UTR/amount/date/note/statement attestation, latest instruction and beneficiary checks, business/account scopes, lock and idempotent writes remain intact. Demo records do not establish bank settlement.

## Verification

- PASS: initial focused tariff/bank suite, 19 tests. Covers initial loading/error/retry, malformed response, stale snapshot, fixed-price copy/read-only endpoint, failed-save draft retention, masked account, Fleet switching, exact-credit confirmation/independent statement check, changed revision rejection, owner-only actions, disputes/reversals and lost-response duplicate protection.
- PASS: final full Fleet suite 108 files / 734 tests; Fleet typecheck and lint. Commit localization guard runs before push.
- Browser attempt: /quotes remained on workspace/session initialization; private page visual acceptance could not be reached. The owned tab was closed.
- NOT RUN: authenticated visual/E2E/screenshots, keyboard/screen-reader and fluent Hindi/Kannada acceptance, live bank mutation and production build against shared dev .next. No 100%/10/10 certification.

## Manual acceptance

1. Open Freight Prices with published tariff, offline API and malformed data. Loading then a retryable error appears. Refresh recovers; failing a refresh keeps a clearly stale table. No rate, amount or zero is invented.
2. Check kg, m³, ₹/km and minimum units; compare exact server tier values. Phone/tablet/desktop can scroll only the rate region, with clear caption, focus and column headings. Accepted request price remains unchanged by a newer tariff.
3. Follow Carrier Payments, then Transport Requests, then the exact job's bank instruction. The overview is not a list of bank credits or a paid indicator.
4. As owner, inspect missing/saved beneficiary; account is masked outside the edit field. Save creates a confirmed version; reject/fail/lost response keeps drafts and does not claim success. Switch selected business/account and check prior bank details/drafts disappear.
5. On isolated request data, match exact UTR/amount/date against your own statement, attest and confirm. A changed instruction/beneficiary, missing attestation, stale read or duplicate click retains existing protections. Do not perform a real financial attestation for a visual test.
6. Verify disputed, reversed, voided and older instructions show their recorded meaning; document references/history remain accessible. Demo advance or a payer report must never read as confirmed bank settlement.
