# VT Backend Integration Requirements & Action Items

> Historical record — current status: [VT status](../../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

**Archived gap snapshot.** This imported list predates the current VT API.
Several routes it calls missing now exist, including order cancellation and
notification read actions. Do not use its proposed SQL, routes, or deployment
claims as current requirements. Use the [API overview](../../api/overview.md),
[generated OpenAPI](../../api/openapi.yaml), and [project status](../../status.md).

> **Audience:** Backend Engineering Team (`@vt/api`)
> **Prepared by:** Frontend Architecture Team  
> **Reference source:** `apps/api/` and `apps/vendor-web/`
> **Status:** Open / Action Required

---

## Overview

During the earlier frontend-to-backend API integration audit for the **VT Vendor E-commerce Application**, we compared contracts against the [endpoint reference](../../api/endpoint-reference.md) and the then-implemented Express routes.

While core flows (auth, catalogue browsing, cart, and order placement) align well, several gaps and architectural constraints in the backend currently prevent native, end-to-end execution of trade chat, buyer negotiations, order cancellations, and notifications.

Below are the exact requirements and recommended route changes needed in the backend.

---

## 1. Trade Chat & Direct Buyer-Initiated Offers

### The Issue

Currently, `POST /api/v1/offers` strictly requires that the authenticated caller be the **seller** owning the lot:

```ts
// apps/api/src/routes/offers.ts line 57:
await requireBusiness(actor, lot.seller_business_id, 'SELLER');
```

If a buyer attempts to initiate a negotiation thread on a product lot via `POST /api/v1/offers`, the backend returns `403 FORBIDDEN` or `400 SELF_OFFER`.

The backend currently expects buyers to initiate negotiations solely through formal RFQs (`POST /api/v1/rfqs`). However, the product design requires an instant trade chat where buyers can directly submit an offer on an existing seller lot and negotiate terms via versioned counter-offers.

### Required Backend Change

Support buyer-initiated offers on published product lots:

1. **Endpoint:** `POST /api/v1/offers` (or `POST /api/v1/lots/:lotId/offers`)
2. **Permission:** Allow verified **BUYER** members to create an offer on any `PUBLISHED` lot owned by another business.
3. **Payload Structure:**
   ```json
   {
     "lotId": "UUID",
     "buyerBusinessId": "UUID",
     "validUntil": "2026-11-08T12:00:00Z",
     "items": [
       {
         "lotId": "UUID",
         "quantity": 10.0,
         "unitPriceMinor": 250000
       }
     ],
     "message": "Interested in 10 MT, offering ₹2,500/MT"
   }
   ```
4. **Behavior:**
   - Create initial terms version in `app.offer_terms_versions` (v1).
   - If `message` is provided, record it in the initial offer interaction or responses table.
   - Allow the receiving seller to counter-offer (`POST /api/v1/offers/:id/respond` with `COUNTEROFFER`), accept, or reject.

---

## 2. Order-Level Cancellation Endpoint

### The Issue

The backend implements cancellation only at the individual consignment level:

- `POST /api/v1/consignments/:consignmentId/cancel` (`apps/api/src/routes/consignments.ts`)

There is currently **no route** for `POST /api/v1/orders/:orderId/cancel`. When a buyer cancels an entire order from the UI orders screen, calling `/orders/:id/cancel` returns `404 NOT_FOUND`.

### Required Backend Change

Add an aggregate order cancellation endpoint:

- **Route:** `POST /api/v1/orders/:orderId/cancel`
- **Permission:** Buyer member of `order.buyer_business_id`.
- **Behavior:**
  - Atomically cancel all pending/unloaded consignments belonging to that order.
  - Release any locked/reserved stock in `app.product_lots` and write compensating `STOCK_RELEASED` events to `app.stock_ledger`.
  - Recalculate advance dues and set `order.status = 'CANCELLED'`.
  - Emit an `ORDER_CANCELLED` event to `app.outbox_events`.

---

## 3. Unit Code Expansion & Conversion Rules

### The Issue

In `apps/api/src/routes/catalogue.ts`:

```ts
const createLot = z.object({
  ...
  unitCode: z.enum(["KG", "TONNE", "LITRE", "PIECE"]),
});
```

The database and API strictly reject standard wholesale Indian mandi units like `"MT"` (Metric Ton), `"Quintal"`, `"Bags"`, `"Boxes"`, or `"Cartons"`, returning `400 INVALID_ENUM`.

### Required Backend Change

Either:

1. **Option A (Recommended):** Add official units to `app.units`:
   - `MT` (dimension: MASS, to_base_factor: 1000)
   - `QUINTAL` (dimension: MASS, to_base_factor: 100)
   - `BAG`, `BOX`, `CARTON` (dimension: COUNT, to_base_factor: 1)
     And expand `z.enum(["KG", "TONNE", "MT", "QUINTAL", "LITRE", "PIECE", "BAG", "BOX", "CARTON"])`.
2. **Option B:** Clarify and formally document canonical base conversions if the backend intends to store only base units.

---

## 4. Notifications API: Mark as Read & Content Enrichment

### The Issue

1. **Mark as Read:** Backend route `GET /api/v1/notifications` returns notification rows, but there are **no endpoints to mark notifications as read**:
   - `POST /api/v1/notifications/:id/read` is missing.
   - `POST /api/v1/notifications/read-all` is missing.
     The `read_at` column in `app.notifications` remains `NULL` indefinitely.
2. **Schema Uniformity:** Database rows have `auth_user_id`, `kind`, `payload` (JSONB), `read_at`, `created_at`.
   The frontend expects user-friendly `title`, `message`, and `deepLink`.

### Required Backend Change

1. **Add Mark-as-Read Endpoints:**
   ```ts
   // POST /api/v1/notifications/:notificationId/read
   router.post(
     '/notifications/:id/read',
     asyncRoute(async (req, res) => {
       await pool.query(
         'update app.notifications set read_at = now() where id = $1 and auth_user_id = $2',
         [req.params.id, req.actor.userId],
       );
       res.json({ data: { success: true } });
     }),
   );

   // POST /api/v1/notifications/read-all
   router.post(
     '/notifications/read-all',
     asyncRoute(async (req, res) => {
       await pool.query(
         'update app.notifications set read_at = now() where auth_user_id = $1 and read_at is null',
         [req.actor.userId],
       );
       res.json({ data: { success: true } });
     }),
   );
   ```
2. **Standardize Payload in Outbox Worker:**
   When `worker.ts` writes events into `app.notifications`, ensure `payload` includes:
   `{ "title": "...", "message": "...", "actionUrl": "/orders/..." }`.

---

## 5. Freight & Demo Payment Prerequisite Flow

### The Issue

In `apps/api/src/routes/commercial.ts:47`:

```ts
if (accepted.rows[0].accepted !== consignmentCount.rows[0].total) {
  throw new ApiError(
    409,
    'FREIGHT_REQUIRED',
    'Accept freight for every consignment before payment',
  );
}
```

In order to test the advance payment flow in staging/demo mode, a buyer must first generate freight estimates using a valid rate card (`POST /freight-estimates/demo`) and then call `POST /orders/:orderId/accept-freight` with `{ estimateIds: [...] }`.

If no fleet owner or demo rate card exists in the environment, the order advance payment is permanently blocked with `409 FREIGHT_REQUIRED`.

### Recommended Backend Improvement

In demo mode (`isDemo = true` or `NODE_ENV !== "production"`):

- Provide an automated helper endpoint or fallback: e.g. `POST /api/v1/orders/:orderId/auto-estimate-freight` or allow `POST /api/v1/orders/:orderId/payments/demo` with an optional `{ autoAcceptDemoFreight: true }` flag to automatically attach demo freight estimates for testing convenience.

---

## 6. Current Subscription Status Query

### The Issue

Sellers can activate a demo subscription via `POST /api/v1/subscriptions/demo`, which inserts into `app.subscriptions`.
However, there is no `GET /api/v1/subscriptions/current?businessId=...` endpoint for the frontend to query:

- Whether the business currently has an active subscription.
- Plan details and expiration timestamp (`ends_at`).
- Daily price update quotas used/remaining.

### Required Backend Change

Add an endpoint:

- **Route:** `GET /api/v1/subscriptions/current`
- **Query Params:** `businessId=UUID`
- **Response:**
  ```json
  {
    "data": {
      "hasActiveSubscription": true,
      "planId": "BUSINESS_MONTHLY_DEMO",
      "startsAt": "2026-11-01T00:00:00Z",
      "endsAt": "2026-12-01T00:00:00Z",
      "status": "ACTIVE_DEMO"
    }
  }
  ```

---

## Summary Checklist for Backend Engineers

| Item | Route                                 | Change Needed                                                |  Priority  |
| :--- | :------------------------------------ | :----------------------------------------------------------- | :--------: |
| 1    | `POST /api/v1/offers`                 | Allow buyers to create offers on published lots (Trade Chat) |  **High**  |
| 2    | `POST /api/v1/orders/:orderId/cancel` | Add aggregate order-level cancellation                       |  **High**  |
| 3    | `POST /api/v1/notifications/:id/read` | Implement mark-as-read endpoint                              | **Medium** |
| 4    | `POST /api/v1/notifications/read-all` | Implement mark-all-read endpoint                             | **Medium** |
| 5    | `GET /api/v1/subscriptions/current`   | Add current subscription status query                        | **Medium** |
| 6    | Unit Enum Expansion                   | Add `MT`, `QUINTAL`, `BAG`, `BOX` to `app.units`             | **Medium** |
| 7    | Demo Freight Convenience              | Auto-accept freight flag for simulated payments              |  **Low**   |
