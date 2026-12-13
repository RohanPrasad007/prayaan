# Wholesale quantity, landed cost, and reorder contract

The Vendor client must keep catalogue prices, freight quotes, and confirmed
order amounts distinct. All monetary fields ending in `_minor` or `Minor` are
paise, represented as decimal strings. A cart is intent, not a stock or price
reservation.

## Units and packs

`GET /api/v1/reference/units` returns `code`, `dimension`, and
`to_base_factor`. Convert quantities only within the same dimension using
`quantityInBase = quantity * to_base_factor`. Catalogue lot `unit_code`,
`asking_price_minor`, `minimum_order_qty`, and `available_qty` are in the
lot's displayed unit. A seller may declare `unitsPerPack` when creating a lot
or set it with `PUT /lots/:lotId/pack-size`. The stored `units_per_pack` is a
decimal string: one physical pack contains that many of the lot's `unit_code`
sale units. For example, a lot sold per KG with `units_per_pack: "25.0000"`
has 25 KG per pack. `quantity / units_per_pack` is the pack equivalent; the
API does not force whole-pack purchases. A null value means **unknown** for a
legacy or undeclared listing. Never infer a conversion from a title, image,
or generic packaging reference. `GET /lots` and `GET /cart` expose the
current value; `GET /orders/:id` uses `units_per_pack_snapshot` for the value
at purchase time. Use the order-item `unit_code` and `unit_price_minor` for
past-order display, since a listing can change later.

## Landed cost

`GET /orders/:id/payment-readiness` returns `freightByConsignment` for every
active consignment:

| State       | `estimateId` / `amountMinor`           | Meaning                                                                      |
| ----------- | -------------------------------------- | ---------------------------------------------------------------------------- |
| `UNKNOWN`   | `null` / `null`                        | No current eligible freight snapshot. Show unknown, never zero.              |
| `ESTIMATED` | Latest active, unexpired carrier quote | A proposal awaiting buyer acceptance. It is excluded from `advanceDueMinor`. |
| `ACCEPTED`  | Current accepted carrier quote         | Confirmed carrier amount used in the advance calculation.                    |

`missingFreightConsignmentIds` lists consignments without accepted freight.
For current upfront orders, a priced current delivery gate and accepted
freight are required; the configured advance is 20% of Goods + Freight = Total.
Historical payment schedules remain historical records. This endpoint is a
readiness view, not independent permission to bypass the current checkout
contract. If multiple carriers quote, the ESTIMATED
entry shows the latest quote for a compact display. Use
`GET /orders/:id/freight-estimates` to show and select among all quotes, expiry,
and terms. Never label ESTIMATED freight as accepted or add it to a confirmed
total. A buyer can use `POST /orders/:id/accept-freight` to accept exact
current quote IDs, then reread readiness and the order.

The Buyer UI also checks active-consignment identity and exact supplied totals.
Other recorded charges and historical totals are displayed separately; missing
components do not become zero. See [the implemented client](../architecture/vendor-wholesale.md).

## Safe reorder

The client first loads the original order and each current listing, groups
duplicate lots exactly, presents any changed/unavailable lines and requires
explicit approval of the current preview. Only the selected original Buyer
workspace can proceed. Existing negotiated cart lines for the same lot block
silent replacement. Historical offers, freight and destination are not reused.

The Vendor client calls `POST /cart/reorder/:orderId` once with
`{ "buyerBusinessId": "<selected original buyer business UUID>" }`, then
reloads `GET /cart?businessId=...` and presents the cart for review. The
server reads the historical order, verifies original buyer membership, and
checks every current listing in one transaction. It upserts all former lines
or none. Mixed sellers remain separate lots in the same cart.

`404 NOT_FOUND` means the order is not owned by the selected buyer business;
it does not disclose another account's order. `409 REORDER_CHANGED` means a
listing is missing, unpublished, repriced, has a different unit, violates its
minimum or stock, or would cause same-business trade. This includes a
negotiated historical unit price that differs from the current catalogue
price or pack conversion. The cart is unchanged on this error. The user should review the current
catalogue and explicitly choose new terms. `400 CART_LIMIT` means adding the
lines would exceed 100 distinct lots. A later checkout still revalidates
price and stock; successful reorder does not lock either.

The server sums duplicate quantities in Postgres and locks current listing rows
for the transaction. Repeated taps replace quantities rather than adding them.
The client verifies receipt lot IDs and the current cart before navigating;
uncertain or unreadable outcomes require cart inspection rather than automatic
POST retry. A new saved delivery gate and current freight/advance approval are
still required at checkout.

## Declaration editing and explicit supply

The pack-size setter accepts optional positive integer `expectedVersion`.
The current Seller editor always pins it; stale updates return
`409 LOT_VERSION_CHANGED`. Clearing `unitsPerPack` records unknown, never one
pack. Packing profiles and purchased snapshots are independent. Supported unit
comparison uses canonical MASS/VOLUME factors, never cross-package inference.
`GET /cart` includes `supply_mode`; only an explicitly `ON_DEMAND` lot can exceed
available stock. Stocked lots retain stock limits, and no vendor-network supply
or fulfilment promise is inferred.

## Platform-price source

The carrier-quote table above describes legacy quote selection. The current
pilot also supports accepted `PLATFORM_TARIFF` snapshots using published rules
and the cargo's own road route. Present its source clearly; do not ask the
Fleet to bid or reprice an accepted amount. See
[current freight flow](../domain/pooled-freight.md) and
[endpoint reference](endpoint-reference.md) for calculation/acceptance fields.
