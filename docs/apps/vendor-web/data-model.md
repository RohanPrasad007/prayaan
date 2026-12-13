# Vendor web client data model

`RequestForQuote.items` preserves all requested IDs/titles/quantities/units,
specifications and optional listing links. `RFQQuote.items` preserves the matching
line quantities and exact string paise prices/totals; `totalMinor` sums rounded
lines without mixing units. Legacy quotation fields describe its first line;
multi-item UI uses the arrays, and request summaries show item counts without
aggregating quantities. [Workflow](../../architecture/vendor-multi-item-rfqs.md).

Bank records retain exact string paise, current payer/payee business, cargo, order/quote/beneficiary version and explicit INSTRUCTED/ACKNOWLEDGED/PAYER_CLAIMED/PAYEE_CONFIRMED/DISPUTED/REVERSED/VOIDED states. Bank amounts never use AggregateOrder floating display totals as transfer authority. RHF/Zod drafts, account numbers and signed receipt URLs are memory-only. See [the workflow](../../architecture/vendor-direct-bank.md).

`ProductListing` preserves the server revision and readonly linked `packingProfiles`. `CreateListingDto` requires 1–20 explicit profile/version/default selections. `OrderItem.packingProfiles` carries only the authorized listing-linked versions, including canonical declarations, archival state and default. Both top-level order items and nested consignment items retain the projection. Missing links stay empty; no private-library or hardcoded pack fallback is supplied. See [listing packing](../../api/listing-packing-handoff.md).

The vendor app has buyer and seller views of the same API-authorized
businesses. The route and database authorities are the
[OpenAPI contract](../../api/openapi.yaml), ordered SQL migrations, and the
[schema catalogue](../../database/schema-catalogue.md). This page identifies
client projections, not a second SQL column inventory.

| Client area                   | Main projection                                                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Profile and workspace         | Session user, active business, membership and capabilities                                                          |
| Catalogue and listing         | Reference category/commodity, seller lot, quantity, availability, price and nullable seller-declared units per pack |
| Cart, RFQ and offer           | Buyer intent, seller response, versioned terms and selected business                                                |
| Order and fulfilment          | Order items, consignment, demo advance/balance, readiness and delivery state                                        |
| Dispute                       | Order-scoped report, evidence and reply visible to authorized participants                                          |
| Subscription and notification | Demo entitlement, payment record, feed and durable read status                                                      |

Types and view models live under `apps/vendor-web/src/types` and
`src/features`; connected adapters live under `src/services/api`. The
business-scoped Query keys in `src/features/query/keys.ts` control selected
server caches. The workspace preference is local client state only, not
authorization. Monetary totals, statuses, revisions, and IDs from the API
supersede optimistic or mock values. See the
[model adapter guide](../../api/model-adapters.md) and
[vendor API integration](api-integration.md).

## Receipt and booked logistics projections

Consignments project confirmed origin/destination snapshots, packing/cargo
versions, accepted freight and estimated delivery. `deliveryReceiptReady` maps
the server readiness boolean; `deliveryReceiptVerifiedAt` maps the persisted
handover timestamp. A status of `delivery_pending_confirmation` alone cannot
choose between PIN issuance, persisted final receipt and historical reviewed reconciliation. Local issued code state is
bound to a consignment and cannot authorize another order. See
[current workflow](../../domain/pooled-freight.md).

`SupplierConsignment.backendStatus` retains the raw independent cargo lifecycle; `cargoRequirements` retains nullable body, refrigeration, hazard and maximum-length declarations. `sellerDispatch` belongs to one exact consignment, including per-cargo journey records. See [fulfilment](../../architecture/vendor-seller-fulfilment.md).

Current listing forms manage linked profile revisions/archive and explicit relinking.
Consignment plans pin the selected authorized profile/version; final measured
staging is separate. See [packing management](../../testing/vendor-packing-management-2026-12-11.md).
