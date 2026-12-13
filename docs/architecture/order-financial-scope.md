# Order financial scope and payment readback

Implementation: [seller receivable repair](https://trello.com/c/qlc8GONa).
Independent [Rohan QA](https://trello.com/c/o5N4MVcg) stays Review/incomplete.

## Authorized projections

Vendor list and detail requests pin the selected `businessId` before awaiting a
response. The API checks active membership and filters both buyer/seller lists and
the detail projection to that business. An actor belonging to the buyer and a
seller cannot accidentally receive the buyer view while selecting the seller.
Omitted business IDs retain authorized account-level legacy selection; current
Vendor callers send the explicit scope. Buyer list rows declare `BUYER_ORDER` so
unhydrated cards retain their authoritative totals while payment readback stays
unavailable until detail loads. UUID and public-reference detail lookup
follow the same rules. An unrelated selected business cannot access the order.

| Projection                           | Monetary scope                                                                          | Order receipts and payment readback                                                                                      |
| ------------------------------------ | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `BUYER_ORDER`                        | Whole-order goods/charges and recorded historical total; explicit current freight state | Whole-order simulation history and `paymentSummary`; not seller allocations                                              |
| `SELLER_GOODS`                       | Only selected seller items/cargo and goods receivable                                   | Empty `paymentRecords`, null advance/balance receipts, null `paymentSummary` and null order/consignment advance schedule |
| Missing or incompatible client scope | Unconfirmed legacy projection                                                           | No inferred payment credit or balance; refresh to load the authorized contract                                           |

No seller allocation exists for whole-order simulated payments. The API does not
query that history for sellers. The client neither prorates it nor subtracts it
from seller goods. Seller cards, detail and printable summary share one financial
component, show the selected seller goods subtotal and explain unavailable payment
allocation. [Freight visibility](order-freight-visibility.md) now supplies explicit withheld/unknown/estimated/accepted states and a separately reconciled current landed total. It does not change tariffs, quote acceptance or payment allocation.

## Minor-unit invariants

`paymentSummary` is buyer-only and always marked `basis:SIMULATION_ONLY`. All
amounts are nonnegative decimal strings in paise or explicit null. Its Zod schema
also generates the OpenAPI response. The server uses bigint arithmetic:

- `advanceDueMinor` and `scheduledBalanceMinor = total - scheduled advance` are
  scheduling information. An unpaid schedule never reduces recorded remaining.
- Only `SUCCEEDED_DEMO` records marked `demo:true` contribute to recorded amounts.
  Zero is a valid recorded amount, distinct from missing/null. Failed/created and
  direct-bank records never contribute.
- `remainingMinor = total - recorded advance - recorded balance`. With no receipt,
  it is the entire simulation total. A fully recorded balance gives zero.
- `balanceDueMinor = total - recorded advance` is available only when an advance
  exists and no balance receipt exists. Without an advance, it is null.
- Invalid/unsafe numeric values, duplicate successful purposes, a balance without
  an advance, advance schedule exceeding total or receipts exceeding total produce
  `INCONSISTENT` with null derived balances. Negative values are never clamped to
  zero. No historical record is rewritten.

For example, seller A goods are INR200, seller B goods INR1800, whole-order freight
INR100 and recorded demo advance INR800. Buyer simulation remaining is INR1300.
Seller A sees INR200 goods receivable and an unavailable allocated balance; there
is no INR-600 seller balance. Freight changes use the saved current order total
and immutable actual demo receipt amount, not a recomputed advance receipt.

## Client actions and compatibility

The adapter accepts only matching buyer scope and a valid summary whose total
matches the order readback. It never calculates a balance from rupee numbers or
uses the advance schedule as a receipt. `remainingBalanceAmount` and
`advanceAmountRequired` are nullable compatibility fields derived from that server
summary; missing legacy summaries stay unavailable. Exact paise strings are
formatted with bigint for authoritative amounts, including values beyond safe
JavaScript integers. Operational delivery status never proves payment credit.

The simulation-balance button explicitly says **Record simulated balance** and
requires the actual buyer business/capability, delivered order, available positive
balance due and current successful read. A synchronous lock prevents duplicate
submissions. Success and failure reconcile server state; an old unmounted scope
cannot refresh a replacement view. Existing backend payment membership, preceding
advance, delivery and already-paid guards remain authoritative.

## Direct bank and release

[Direct-bank instructions and party records](vendor-direct-bank.md) remain separate
per-consignment owner-controlled flows. A payer report is not payee credit; even a
payee statement is not an automated bank integration. Confirmed credit or order
release is not converted into a demo advance or demo balance. No real transfer,
settlement inference, allocation/backfill or database migration is performed.
No environment/dependency change; hosted acceptance remains a separate gate.
Release the API projection and matching Vendor build together (API first). An older
API without this summary produces unavailable balances, never a guessed payment.
See [verification](../testing/order-financial-scope-2026-12-12.md).
