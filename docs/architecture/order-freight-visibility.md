# Order freight visibility and accepted landed cost

Implementation: [freight state repair](https://trello.com/c/U3f7X2Mx).
Independent [Rohan QA](https://trello.com/c/QpRYAcUq) remains Review/incomplete.
[Financial scope and payment readback](order-financial-scope.md) remains separate.

## Explicit projection

The order and each visible consignment include `freightView`. Order scope remains
`BUYER_ORDER` or `SELLER_GOODS`; the API checks the selected business before reading
private current quote data. Seller responses never query buyer quotes to fill a UI.

| State          | `amountMinor`                      | Meaning                                                                                             |
| -------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------- |
| `WITHHELD`     | null                               | Seller projection; buyer-private freight and quote identity are withheld                            |
| `UNKNOWN`      | null                               | No eligible current quote or missing/invalid legacy metadata                                        |
| `ESTIMATED`    | Exact paise string, including zero | Current proposal; not accepted and excluded from accepted landed total                              |
| `ACCEPTED`     | Exact paise string, including zero | Actual eligible accepted quote; zero requires this explicit state                                   |
| `NOT_REQUIRED` | null                               | Cancelled cargo or no active consignments; no current freight component, not a free-freight promise |

A consignment view also has `estimateId` (null for withheld/unknown/not-required).
Aggregate views do not pick an arbitrary quote ID. Mixed accepted/estimated cargo
is ESTIMATED if every active component is known; any unknown makes the aggregate
UNKNOWN. Cancelled cargo is excluded. With no active cargo the state is NOT_REQUIRED.

Compatibility `freight_total_minor` is an accepted amount only; it is null when
withheld, unknown or estimated. Seller `total_minor` remains its goods receivable,
with no invented freight addition. Buyer consignment total/advance schedule is null
until its freight is accepted. Actual quote, tariff, saved order, payment receipt
and accepted snapshot records are not modified by this read projection.

## One current-quote policy

`readOrderFreight` and `freightComponent` are shared by order detail and the existing
payment-readiness route. The extraction retains its sources, ordering, supersession,
proposal expiry and upfront cargo-fingerprint checks. A changed upfront cargo/gate
snapshot retires stale quote projection. Already accepted quotes retain the existing
expiry behavior; legacy and upfront payment policies are not changed.

This task does not create a new quote-acceptance or payment path. Payment readiness
and explicit checkout consent remain authoritative for writes. A displayed estimate
or zero never becomes implicit acceptance.

## Current landed cost versus historical record

Buyer `landedTotalMinor` is available only when every active freight component is
accepted and exact goods + accepted freight + charges reconcile to the saved order
total. Incomplete components or a mismatch produce null. The buyer's saved
`total_minor` is preserved and labelled **Recorded order total (historical)**.
A mismatch is displayed for reconciliation, not silently repaired or refunded.
Simulation balances still use their separately labelled server payment summary;
direct-bank instructions, payer claims and payee credit remain separate.

The Vendor adapter preserves these states and nullable accepted amounts. Missing
legacy metadata never turns a raw numeric zero into accepted freight. It excludes
cancelled cargo from current landed reconciliation. Cards, detail, consignment
financials and printable summary use shared freight labels and exact bigint price
formatting. LandedCost reuses the same state labels and reconciliation helper.
Seller scopes display goods receivable and **Freight withheld — buyer-only**.

## Rollout and verification

Deploy the API contract before the paired Vendor build. An older backend without
explicit freight state produces unknown/unavailable current freight, while its
historical purchase total remains visible to the authorized buyer. No migration,
new dependency or environment change. No actual shipment/quote/payment repair.
[Local verification](../testing/order-freight-visibility-2026-12-12.md) is distinct
from independent account acceptance and the deferred 13 December hosted gate.
