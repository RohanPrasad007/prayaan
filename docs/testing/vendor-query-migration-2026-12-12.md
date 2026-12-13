# Vendor business-scoped Query migration — 12 December 2026

Implementation owner: Lakshay Goyal. [Implementation card](https://trello.com/c/om2SXCZc).
Independent QA: Rohan Prasad. [Review handoff](https://trello.com/c/BXtKSFQh).

## Delivered behavior

| Surface                           | Query and mutation boundary                                                                                                                                                                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Order freight/payment readiness   | One atomic user/business/order-scoped read replaces effect-owned arrays. Calculation, acceptance and advance use non-retrying mutations, invalidate the current order/detail list and refetch freight.                                            |
| Catalogue and product procurement | Both additions share a scoped mutation, explicitly pass the selected business and invalidate only that actor/business cart and validation. Session generations reject late results. Rejected additions retain confirmed cache and visible errors. |
| Profile                           | Scoped PATCH mutation; actor/business changes remount the form. An old completion cannot refresh a replacement session or report success in its view.                                                                                             |
| Direct order reference lookup     | Explicit `fetchQuery` with actor/business/reference key. Request revisions retire old successes/failures after a scope change or unmount.                                                                                                         |
| Accepted-agreement checkout       | Scoped existing-order Query lookup and non-retrying conversion mutation. Existing orders are reused; confirmed destination/receiver and lifetime guards remain mandatory.                                                                         |
| Trade Chat                        | Conversation-scoped message/counter/revision/acceptance mutations retain exact terms, version checks, readback identity and duplicate-submit guards.                                                                                              |
| Bank, e-way and weight decisions  | Scoped non-retrying mutations retain confirmation, uncertain-outcome, idempotency and readback gates. They do not establish bank settlement or official authenticity.                                                                             |

Freight refresh failure keeps the last confirmed amount visible with an error.
Calculation, acceptance and payment cannot proceed from the failed read; explicit
refresh restores authoritative state. A successful write followed by failed
readback reports that distinction without automatically repeating the write.

The identity-keyed `VendorQueryProvider` clears the old private client on actor,
business or sign-out changes. Scoped keys complement transport generations; they
do not replace API authorization and membership/capability checks.

## Ownership boundaries

Existing listing, order, fulfilment, cart, checkout, issue, RFQ, notification,
subscription, packing, contact, document and review server reads already use
Query. This follow-up removes the remaining freight effect-owned record cache
and brings direct order/agreement lookups under Query.

Public taxonomy/filter metadata may keep shared keys within the isolated client.
Auth restoration and OTP belong to the auth context. Debounced map autocomplete,
browser files, gate drafts, confirmation checkboxes, upload progress and financial
uncertain-outcome controllers remain ephemeral UI/workflow state. Never replace
their guards with optimistic cache success or automatic write retry. Other
form/UI adoption and new features remain separate cards.

No dependency, API contract, migration or environment change is required.
No production/database records are changed by this client migration.

## Verification

Local verification passes: 588 Vendor tests across 87 suites, Vendor typecheck,
ESLint and production build. Documentation links pass for 298 Markdown files.

- Full Vendor suite, TypeScript, ESLint and production build.
- Regressions cover retained freight through refresh failure/retry, signed-out
  freight denial, old acceptance/profile completions after actor change, scoped
  cart invalidation, rejected cart writes, retired-session completion, direct
  reference keys and late lookup failure after a business switch.
- All 29 selected production-build Chromium journeys pass: Vendor identity/auth
  guards, negotiation recovery and Trade Chat desktop/mobile, including focus
  during a profile write, exact accepted terms and accessibility checks.
  Controlled routes do not establish live acceptance.

## Rohan acceptance

Use matching Vendor/API revisions, an authorized account with businesses A/B,
and a separate account C. Record exact commits, per-case results and sanitized
screenshots on the Review card.

1. Check records, profile drafts and carts across A → B → C → sign-out.
2. Fail freight refresh: retain confirmed amounts, block stale writes and recover
   with Refresh freight. Reject writes without automatic retry or false success.
3. Delay A's acceptance/profile/cart/lookup, switch to B, then finish the response.
   B must receive no old notice, navigation or profile refresh.
4. Check catalogue and product-detail additions invalidate only the selected
   cart/validation scope and preserve confirmed data on rejection.
5. Open an accepted agreement twice; reuse its order and booked snapshots without
   another conversion/payment. Confirm exact current-price approval remains.
6. Regression-check Chat, bank/e-way decisions and weight review; preserve actor,
   duplicate-submit, stale-state and readback gates.

Hosted verification is deferred to the 13 December release work because of the
Vercel account deployment gate. Real bank/document/provider acceptance remains
independent. Rohan's card stays in Review until he supplies evidence.
