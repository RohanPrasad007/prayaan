# VT frontend model adapters

The Vendor e-way service validates the private GET context, exact parties and versioned evidence history directly. It does not infer a decision/generator from order status or map PARTY_SUPPLIED/MANUALLY_REVIEWED to official verification/readiness. [Client workflow](../architecture/vendor-party-eway.md).

Current Vendor adapters retain each consignment origin/destination contact snapshot as pickupContact/deliveryContact. Do not derive either from profile/listing phone or copy another Seller pickup. [Operational contact contract](shipment-contacts.md) defines verification labels, missing values and version-pinned active updates.

This guide records cross-client conversion rules for vendor web, fleet owner,
and driver. Some field examples originated in the imported client models;
check each current adapter and the generated [OpenAPI contract](openapi.yaml)
before using an example in new code. The ordered SQL migrations and API
handlers are the executable database and HTTP authorities. The
[status page](../status.md) lists current verification limits.

## 1. Money: whole rupees in the UI, paise in the API

Every API field ending in `_minor` is an **INR paise** amount. PostgreSQL
stores it as `bigint`; `pg` serializes it as a decimal **string** in responses.
For example, `asking_price_minor: "5820000"` means ₹58,200.00. The current
frontend field `sellerAskingPricePerUnit: 58200` means the same amount in whole
rupees. The frontend field `aggregateGoodsAmount: 169040` maps to
`goods_subtotal_minor: "16904000"` in an order response.

| Frontend field             | Backend field                                                                     | Direction                                                                                    |
| -------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `sellerAskingPricePerUnit` | `product_lots.asking_price_minor`                                                 | Multiply by 100 for `askingPriceMinor` requests; divide for display.                         |
| `aggregateGoodsAmount`     | `orders.goods_subtotal_minor`                                                     | Read server value after order creation; do not submit the UI calculation as the order price. |
| Freight total              | `orders.freight_total_minor`                                                      | Read the accepted server quote.                                                              |
| Advance due                | `orders.advance_due_minor`                                                        | Read the server-calculated amount.                                                           |
| Negotiated unit price      | `offer_items.unit_price_minor` and `offer_versions.terms_snapshot.unitPriceMinor` | Convert at the API boundary.                                                                 |

The current API accepts safe integer JSON numbers for unit prices and price
filters, then uses `bigint` internally for totals. Use decimal input strings
inside the UI and convert only at the request boundary. Reject values whose
paise representation exceeds `Number.MAX_SAFE_INTEGER`; the database can hold
larger `int8` values, but these request validators currently do not accept
them. Do not compute financial values with binary floating point.

```ts
export function rupeesToMinor(rupees: string | number): number {
  const text = String(rupees).trim();
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new Error('Enter rupees with at most two decimal places');
  const paise =
    BigInt(match[1]!) * 100n + BigInt((match[2] ?? '').padEnd(2, '0'));
  if (paise > BigInt(Number.MAX_SAFE_INTEGER))
    throw new Error('Amount is too large for this API');
  return Number(paise);
}

export function minorToRupees(minor: string): string {
  if (!/^\d+$/.test(minor)) throw new Error('Invalid paise value');
  const value = BigInt(minor);
  return `${value / 100n}.${String(value % 100n).padStart(2, '0')}`;
}

rupeesToMinor(58200); // 5820000
minorToRupees('5820000'); // "58200.00"
```

Keep money as strings or `bigint` in frontend state. Format for locale only
when rendering. PostgreSQL `numeric` quantities such as `available_qty` may
also arrive as strings; parse them as decimal values with the precision the
screen requires.

## 2. Negotiation feed: render formal transactions as bubbles

The backend's deal state is held in `offers`. `offer_versions` is the immutable
terms history. `offer_responses` records a formal `ACCEPT`, `COUNTEROFFER`, or
`REJECT` action. A `message` on a response is optional context for that action.
Free-form messages use `GET/POST /api/v1/offers/:offerId/messages`; they do not
change commercial terms. The worker writes an in-app notification for the
other business, but clients must refetch the offer after receiving it.

`GET /api/v1/offers/:offerId` returns:

```json
{
  "data": {
    "id": "<offer-id>",
    "status": "COUNTERED",
    "version": 2,
    "proposed_by_business_id": "<buyer-or-seller-id>",
    "total_minor": "16904000",
    "items": [
      {
        "lot_id": "<lot-id>",
        "quantity": "2.0000",
        "unit_price_minor": "8452000"
      }
    ],
    "versions": [
      {
        "id": "<version-id>",
        "version_number": 2,
        "proposed_by_business_id": "<business-id>",
        "terms_snapshot": {
          "items": [
            {
              "lotId": "<lot-id>",
              "quantity": 2,
              "unitPriceMinor": 8452000,
              "lineTotalMinor": "16904000",
              "unitCode": "KG",
              "title": "Grain"
            }
          ],
          "totalMinor": "16904000",
          "validUntil": "<ISO time>"
        },
        "created_at": "<ISO time>"
      }
    ],
    "responses": [
      {
        "id": "<response-id>",
        "response_type": "COUNTEROFFER",
        "version_number": 2,
        "message": "Revised price",
        "created_at": "<ISO time>"
      }
    ]
  }
}
```

Build the existing `NegotiationThread.messages: ChatMessageItem[]` projection
from `versions`, `responses`, and the separate `messages[]` chat records.
Render one terms bubble per version, with its `terms_snapshot.items[]` as the
optional `CommercialOffer`. Attach the formal response whose version matches,
and show its `message` if present. Render free-form chat records as ordinary
messages using their own IDs and timestamps. A counteroffer adds a new version;
`ACCEPT` and `REJECT` act on the current version. Keep the API's `status` and
`version` as the source of truth. Page older chat with
`GET /offers/:offerId/messages?limit=50&before=<uuid>`; offer detail includes
only the latest 50 chat records.

Typical seller flow:

1. `POST /api/v1/offers` with `Idempotency-Key` and
   `{lotId,buyerBusinessId,validUntil,items:[{lotId,quantity,unitPriceMinor}]}`.
2. `POST /api/v1/offers/:id/publish` with a new idempotency key.
3. Both parties read `GET /api/v1/offers/:id` before responding.
4. The non-proposing party calls `POST /api/v1/offers/:id/respond` with
   `{responseType:"COUNTEROFFER",businessId,expectedVersion,items:[...],message:"..."}` or
   `{responseType:"REJECT",businessId,expectedVersion,message:"..."}`.
5. For `ACCEPT`, send `{responseType:"ACCEPT",businessId,expectedVersion}` with an idempotency key.
6. The buyer calls `POST /api/v1/offers/:id/convert-to-order` with an
   idempotency key and `{destination:{...}}`. Acceptance does not reserve stock.

An offer supports 1–20 distinct published lots from one seller, including its
anchor `lotId`. Render every `items[]` line, not the single-item shortcuts.
The backend validates whose turn it is, the current version, the deadline,
stock, and minimum quantity. On `409`, refetch the offer and make the user
review the latest terms.

## 3. Inventory: the listing is a projection of two histories

`ProductListing.availableQuantity` and
`ProductListing.sellerAskingPricePerUnit` can remain display fields in the
frontend, but update them only from API responses. A quantity change is a
business command, not a direct row edit:

```text
POST /api/v1/lots/:lotId/quantity  { "availableQty": 1250 }
POST /api/v1/lots/:lotId/price     { "askingPriceMinor": 5820000 }
GET  /api/v1/lots/:lotId/stock
GET  /api/v1/lots/:lotId/prices
GET  /api/v1/price-change-quota?businessId=<seller-id>
```

The quantity command locks the listing, changes its current balance, and
appends a `SELLER_ADJUSTMENT` row in `stock_ledger` in one transaction. Order
creation or accepted-offer conversion subtracts stock and writes an
`ORDER_RESERVED` ledger row. The stock endpoint returns the newest 100 events
with `delta_qty`, `balance_qty`, `event_kind`, and `occurred_at`.

The price command locks the listing, increments the seller business's IST-day
counter, updates the current asking price, and appends a row to
`listing_price_versions` in one transaction. The quota is **two changes per
seller business per Asia/Kolkata calendar day**, shared across all its lots.
`GET /price-change-quota` returns `{istDay,used,remaining,limit}`. `429
PRICE_LIMIT` means the quota was exhausted. The price history endpoint returns
the newest 100 versions. Show the returned listing `version`, refresh the
quota after a price change, and refetch after a conflict.

## 4. Email login and sensitive-action confirmation

All three clients use email OTP for sign-in. Any valid email can sign in and
create a vendor or fleet business. The fleet owner supplies a driver's email
when adding them, then the driver completes the activation challenge before
their first email OTP. Better Auth sets an HttpOnly session cookie after
`POST /api/auth/sign-in/email-otp`; send it on `/api/v1` requests. The mobile
app must keep the cookie in its platform's secure cookie storage.

Successful assigned-Driver verification of the exact Buyer PIN is final carrier receipt, without an additional email challenge or Buyer confirmation button. Issuance alone does not complete. Whole-trip single-cargo, pooled consignment and split-drop APIs return persisted receipt state; old confirmation URLs only read completed state. See [receipt contract](../architecture/delivery-pin-final-receipt.md).

The five-minute CONFIRM_DELIVERY email action remains for seller-managed self-dispatch only, bound to its exact consignment and explicit Buyer proof/receipt consent. It is not a login OTP. Login, offer acceptance and unrelated sensitive actions retain existing rules. Carrier resources return DELIVERY_PIN_REQUIRED instead of sending another action email.

Set `EMAIL_OTP_MODE=smtp`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
`SMTP_PASSWORD`, and `SMTP_FROM` on the **API server only** in every
environment. The code arrives in the recipient inbox; the API never logs it.
Each client needs its own browser or device sign-in check against the preview API.

## 5. Screen ownership and rollout order

| Client                | Initial integration                                                    | Next screens                                                                                  |
| --------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Ecommerce platform    | Email OTP → `/me` → workspace selection → catalogue with paise adapter | Cart/order, RFQ, versioned offers, stock/price history, freight, buyer delivery confirmation. |
| Fleet-owner dashboard | Email OTP → fleet workspace → vehicles and drivers with email          | Standing truck, requests, trip planning, assignment, variance review.                         |
| Driver mobile app     | Activation challenge by email → email OTP → activate → driver session  | Dashboard, duty status, assignments, evidence upload, load events, delivery submission.       |

Use [frontend-integration.md](frontend-integration.md) for route tables, body examples,
deployment setup, and demo boundaries. Keep server-generated IDs, monetary
totals, statuses, and listing/offer versions authoritative after every write.
