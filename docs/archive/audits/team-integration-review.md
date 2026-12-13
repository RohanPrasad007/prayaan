# Team integration review, 2026-11-01

> Historical record — current status: [VT status](../../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

This file maps the frontend team's `BACKEND_INTEGRATION_REQUIREMENTS.md` to
the implemented API. The review is a request list; the live schema and routes
remain authoritative.

| Review item               | Result      | Frontend contract                                                                                                                                                                                                                                                                                                         |
| ------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Buyer-started trade offer | Implemented | `POST /api/v1/offers` accepts an active buyer of a published seller lot. It starts `OPEN`; a seller-started offer starts `DRAFT` and still needs publish. `message` is stored on the first immutable version's `terms_snapshot`. The table is `app.offer_versions`, not `offer_terms_versions`.                           |
| Whole-order cancellation  | Implemented | `POST /api/v1/orders/:orderId/cancel` atomically cancels all remaining pre-loading consignments. Any loaded or departed consignment rejects the entire request. Restored stock is recorded as `CONSIGNMENT_CANCELLED`, the existing stock-ledger reason code, and an `ORDER_CANCELLED` outbox event is emitted.           |
| Wholesale units           | Implemented | `MT`, `QUINTAL`, `BAG`, `BOX`, `CARTON` are available alongside existing units. `GET /api/v1/reference/units` returns their dimensions and conversion factors. Price is per selected unit in paise. For `BAG`, `BOX`, and `CARTON`, factor 1 is only a count basis; it does not assert equivalent package size or weight. |
| Notification reads        | Implemented | `POST /api/v1/notifications/:notificationId/read` and `POST /api/v1/notifications/read-all`; reads are recipient-scoped. New worker notifications contain `title`, `message`, and `actionUrl` in `payload`. Older notifications may lack these optional display fields.                                                   |
| Demo freight prerequisite | Implemented | `POST /api/v1/orders/:orderId/payments/demo` accepts `autoAcceptDemoFreight:true` for an advance. Missing estimates use an explicit illustrative 100 km at ₹20/km per consignment. It is not a carrier quote. The normal rate-card, estimate, and accept-freight flow remains available.                                  |
| Current subscription      | Implemented | `GET /api/v1/subscriptions/current?businessId=...` returns active demo plan status and the two-per-IST-day price-change quota.                                                                                                                                                                                            |

The supplied `https://vt-seven.vercel.app` and local
`http://localhost:5173` origins are explicitly allowed in the revised API.
Both `WEB_ORIGIN` and `WEB_ORIGINS` refer to other **calling frontend** origins.
The API's `BETTER_AUTH_URL` origin is also accepted by CORS and Better Auth.
See [the frontend handoff](../../api/frontend-integration.md#browser-origins-and-cors)
for deployment and preflight checks. The currently deployed version still omits
the local origin response header; redeploy the revised API before testing it.
