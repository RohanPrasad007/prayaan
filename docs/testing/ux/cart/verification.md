# Cart — card 399

Card: https://trello.com/c/UmXkWLIi
Base: origin/main 78c241ad. Focused Vendor Cart changes; existing cart APIs, sale units, permissions and checkout routes retained.

## Changes and causes

The old quantity input mutated on every keystroke. Empty input became zero and the service treated it as removal. Quantities now remain local drafts until Save quantity; clearing or intermediate typing never writes. Validation sits beside the field, including MOQ, stock and four-decimal precision. On-demand items are not capped by stocked quantity. Failed saves retain the edit; Discard is explicit. Standard checkout pauses for unsaved edits, invalid items, own-Seller items, pending writes or unconfirmed reads.

Seller groups, exact sale units and goods subtotals now lead the page. Pack metadata is available in a disclosure. The summary is goods-only; freight/advance/other charges are reviewed at checkout instead of showing a premature total or an APMC arrival payment claim. Money displays two decimal places. Empty/error/loading states have clear next actions.

Negotiated lines group by agreement, with one exact offerId checkout link per agreement. Standard checkout excludes these lines using mode=standard. Incomplete references do not fall back into generic checkout; Trade Chat is the recovery path. Saved agreement totals are not represented as fresh accepted terms; checkout still rechecks them.

A synchronous write lock prevents duplicate rapid clicks. Mutations do not automatically retry. Quantity/removal readbacks must match the intended result, and both successful and ambiguous failed writes revalidate only the originating business. Cached items remain visible on background read failure, with checkout disabled. Per-user/business component scope prevents stale drafts or dialogs carrying across workspace changes. Clear-all confirmation explicitly includes both catalogue and saved agreement items, without cancelling agreements/orders.

## Evidence

PASS: Vendor full Vitest suite, 111 files / 824 tests. Final focused Cart/service suite 33 tests after recovery/empty-state changes; typecheck, lint and diff check. Focused page/component checks rerun after item-local error wiring.

Coverage includes mixed standard/negotiated carts, multiple lines for one agreement, missing reference recovery, own-Seller blocks, stale validation with cached items, mismatch readback, duplicate clicks, partial clear failure, originating-business invalidation, intermediate/empty quantity input, MOQ/stock/precision/on-demand, explicit discard and successful confirmed readback.

Browser PASS: synthetic read-only fixture with two Sellers, one stock notice and a saved negotiated agreement, at 1280×900 and 390×844. No horizontal page overflow. Typing 1200 sent zero writes and paused standard checkout. Explicit Save sent one PUT rejected locally with 403 QA_READ_ONLY; 1200 draft remained and error displayed. Refresh/readback recovered without a write replay. Negotiated checkout linked to its exact agreement. No request reached a live write endpoint.

NOT RUN: authenticated live cart writes, checkout/order/payment creation, full Playwright journey, physical devices, screen reader or full keyboard audit. Visual screenshots do not certify a 10/10 score.

## Manual test steps

1. Add standard items from two Sellers plus a negotiated agreement. Confirm Seller/unit/quantity/subtotals, standard-only summary and one checkout action per agreement.
2. Clear a quantity field, type a new quantity slowly, then inspect Network. There must be no PUT/DELETE until Save. Checkout pauses for unsaved edits. Discard restores the saved quantity.
3. Exercise below MOQ, over available stock, zero, negative and more than four decimals. Save stays blocked with a nearby reason. On-demand stock does not cap a valid order.
4. Save a valid quantity; confirm fresh returned quantity and subtotal. Reject a save or lose the response: retain the edit, re-read the cart, show ambiguity and do not replay automatically.
5. Remove an item; fail its readback and partially fail clear-all. Show current server state and a recovery action; never announce false completion.
6. Fail a background cart read: keep cached items visible but pause checkout. Retry and confirm the correct business cart. Switch business during an in-flight mutation: invalidate only its original scope; no old draft/dialog leaks.
7. Open standard checkout from a mixed cart: mode=standard. Open each agreement: correct offerId. Missing/mixed agreement context stays blocked and links to Trade Chat.
8. On mobile, inspect all quantity controls, error placement, pack disclosure, summary and agreement cards; test real keyboard, focus and screen reader before final usability sign-off.

## Screenshots

Synthetic fixture data only.

- [Before desktop](before-desktop.png)
- [Before mobile](before-mobile.png)
- [After desktop](after-desktop.png)
- [After mobile](after-mobile.png)
- [Retained draft after rejected Save](save-error-draft.png)
- [Agreement-specific checkout](agreements.png)
