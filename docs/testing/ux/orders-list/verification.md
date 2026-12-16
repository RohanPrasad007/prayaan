# Orders list — card 401

Card: https://trello.com/c/FPsh23PB
Base: origin/main 78c241ad. Green branding retained. No backend routes, permission, payment, freight or fulfilment policy changed.

## What changed and why

The previous list combined Buying/Selling and hydrated only the first 15 combined records. Selling records outside that first group could be incomplete. The list now uses the existing role-specific detail reader with bounded pagination (15 per page, up to the server's 100 recent references). Dashboard's default first-page behavior stays intact. Failed details retain their reference and recovery link; they never become fabricated empty cargo or zero money. Counts, search and sort are explicitly current-page values; older references have a separate server lookup.

Buying/Selling scope and current business are explicit. Cards lead with product, counterpart, goods subtotal and route; order status and consignment stages remain separate. They offer one contextual next step, with packing/PIN links to the specific consignment. Optional financial details and printable summary remain available. Delivered does not imply paid, settled or live GPS. Conflicting order/consignment completion is flagged for checking, not repaired by inventing events.

The old Active filter omitted confirmed orders; these now appear. Default sort puts records with a review/preparation action first, newest within that group; users can choose date or exact authorized goods-subtotal sorts. Missing dates/amounts are not treated as current/zero. Seller amounts and products exclude other Sellers' consignments, and unknown money stays unavailable.

Filters persist in a scoped URL. Detail and fulfilment Back links accept only a validated local Orders return target. A small navigation hook waits for async cargo content before scrolling to its anchor; background refreshes do not repeat that scroll. These are the only changes to detail/fulfilment pages in this card.

Reference lookup is explicit, with no request per search keystroke. Its exact reference and business/role are validated before cache entry and again before display, including a shared pending request during role switching. Unmounted or changed-workspace lookups cannot overwrite the new view. Mobile keeps secondary filters collapsed so orders appear sooner, with 44px actions and no page overflow.

## Verification

PASS: full Vendor Vitest suite, 114 files / 847 tests. Final focused list/helper/service/financial/detail/fulfilment/pickup suite: 7 files / 114 tests, plus 39 detail/fulfilment/pickup checks after anchor wiring. Final typecheck, lint and diff whitespace check.

Regression coverage: Buyer/Seller role selection before bounded hydration, newest-first page slices, partial failures, confirmed Active status, mixed cargo stages, exact cargo action paths, unknown dates/money, exact large money, URL scope and safe return targets, mounted cache-window refresh, business switch, role switch during shared lookup, valid/mismatched reference readback and retained filters.

Browser PASS: isolated read-only synthetic fixture at 1280×900 and 390×844. Buying shows three records; Selling shows its distinct one record and Buyer counterpart. No horizontal overflow. Search changes the URL and no-results state with the order request count unchanged (16 before and after the settled typing check). No writes occurred. Opening an order and using its Back link restored q=Rice. Injected one detail failure: two known orders remained, and ORD-QA-72 appeared as an unavailable reference rather than a false empty/zero record. On a fresh build/navigation, Prepare pickup reached the exact Seller cargo anchor at about 96px below the fixed header.

NOT RUN: authenticated live order lifecycle, real dispatch/PIN/payment mutations, server pagination beyond fixture data in the browser (covered by service tests), true production/network races, physical device/keyboard and screen reader/full keyboard audit. These results do not certify a 10/10 usability score.

## Manual review

1. Open Orders under Buying and Selling in a dual-capability business. Check the business name, correct counterpart and role-specific records. Switch business during a pending lookup; old data/errors must not appear.
2. Review an order with several cargo stages. Identify overall order status separately from each consignment. A delivered consignment must not complete other cargo or claim payment settlement.
3. Test Prepare pickup and delivery PIN/progress links with the actionable cargo after another Seller's first cargo. Verify exact order/cargo and that asynchronous loading still reaches the anchor.
4. Use newest/oldest, goods-subtotal sorts and Active. Confirm confirmed orders are active, unknown values stay unknown, and Seller sorting uses their own goods only.
5. Filter by product/route/reference, open details/progress, return using Back links and browser Back. Confirm scope, query, status, sort and page persist. External/malformed return targets fall back to Orders.
6. Use page 2 with more than 15 records. Confirm it hydrates the selected role's next records, states its bounded scope and provides older-reference lookup. Fail one/all details; do not announce no orders or invent status.
7. Type searches slowly: no API call on each keystroke. Explicitly look up a valid and a missing reference. Retry a failed read; do not show an unrelated or mismatched cached result.
8. Test desktop/mobile filter controls, financial disclosures, printable summary and reorder as the authorized Buyer. Complete physical-device, keyboard and screen-reader sign-off before final usability approval.

## Screenshots

Synthetic data only.

- [Before desktop](before-desktop.png)
- [Before mobile](before-mobile.png)
- [After desktop](after-desktop.png)
- [After mobile](after-mobile.png)
- [Selling mobile](selling-mobile.png)
- [Partial detail failure](partial-details.png)
