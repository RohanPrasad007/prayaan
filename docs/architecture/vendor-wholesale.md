# Vendor wholesale quantities, landed cost and reorder

Implementation card: https://trello.com/c/5wNowY1T. The [API contract](../api/wholesale-order-contract.md) defines server ownership; [verification](../testing/vendor-wholesale-2026-12-11.md) separates implementation checks from independent acceptance.

## Units and declarations

Catalogue detail, procurement, grouped cart lines, order detail and order summaries display the actual sale unit and nullable sale units per declared pack. Orders use the purchase-time snapshot; catalogue and cart use the current declaration. A missing pack remains unknown. Partial pack equivalents are allowed; four-place truncation is labeled approximate. Declaring sale units per pack does not create a measured packing profile or establish gross weight, tare or vehicle capacity.

The optional create-listing declaration is scoped to the current viewer, business and sale unit. The separate Seller pack editor pins the initially loaded lot version; background changes require explicit reload rather than silently rebasing a draft. Its setter accepts optional `expectedVersion` for existing-client compatibility; the new editor always supplies it. A stale version returns `409 LOT_VERSION_CHANGED`. Saving null clears the declaration without changing historical snapshots.

Quantity comparison loads canonical API factors only after an explicit action. It supports same-dimension MASS and VOLUME comparison, with exact decimal arithmetic and visible approximation. It does not convert generic bag, box, carton or piece counts into another package or mass, and does not change the purchase unit, quantity or price.

Only a lot explicitly declared `ON_DEMAND` may exceed current available stock; this is seller-declared supply, not reserved inventory or invented network sourcing. Stocked purchases remain blocked above actual available stock. Server checkout remains authoritative for eligibility and fulfilment.

## Landed cost

Buyer order detail reads current payment readiness using viewer/business/order/active-consignment Query keys. Each active cargo has exactly one valid ACCEPTED, ESTIMATED or UNKNOWN component. Unknown freight is never zero and estimates do not become accepted charges. A current combined total is displayed only when every required component is accepted and exact server goods, accepted freight, recorded other charges and total agree. Historical order totals remain separately labeled, even when current freight is missing. This panel changes no quote, payment, invoice or tax record.

## Safe reorder

Only the selected original Buyer in the Buyer workspace can open the action. A fresh raw-order read preserves authoritative historical quantity, unit, pack snapshot and price; current lot reads identify deleted/inaccessible/unpublished or changed seller, unit, pack, minimum, stock and price. Duplicate historical rows are grouped with decimal arithmetic. Conflicting local negotiated cart lines require explicit review instead of silent replacement. Historical negotiated prices do not become fresh accepted offers.

The user approves the exact displayed preview fingerprint. Refresh invalidates consent; changed or unavailable lines block copying. The server transaction rechecks every historical lot, locks the cart and current lot rows, sums quantities in Postgres, enforces the distinct-lot cap and upserts all lines or none. Repeated submissions replace the same quantities rather than incrementing them. This does not reserve future stock or price.

The client requires a matching receipt and current cart readback before updating the scoped cart cache and navigating. Duplicate taps are guarded synchronously. Unknown outcomes or accepted writes with failed readback direct the user to inspect the cart; POST is not automatically retried. Old viewer/business responses cannot navigate or call a new scope's save callback. New checkout still requires a current saved delivery gate, actual freight/price preview and explicit advance consent; historical destination and freight are never copied as authorization.

## Release boundaries

No new dependency, environment variable or database migration is introduced. Canonical migrations167–171 are applied; matching application builds and independent broader catalogue/order acceptance remain required. See [the shared rollout](../operations/migration-rollout-2026-12-11.md). Local synthetic fixture evidence does not establish real sign-in, browser/device acceptance, hosted readiness, stock reservation or bank settlement.
