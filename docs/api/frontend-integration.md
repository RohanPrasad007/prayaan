# VT backend integration handoff

Use the shared per-consignment inline Seller pickup panel. Readiness carries non-secret timing; store the explicit issued PIN only in component memory, never Query or browser storage. Reloads require explicit reissue after server cooldown and fresh prerequisites. Legacy fulfilment links target the main panel. See [policy](../architecture/vendor-inline-pickup.md).

Use the exact cargo/current-trip `assignment` and `assignmentResolution` for transport visibility. Do not read flattened assignment fields or Fleet-private lists. Preserve `assignmentHistory` separately; missing plate/name is not unassigned, and assignment is not pickup evidence. See [policy](../architecture/order-assignment-visibility.md).

[Profile-confirmed cargo readiness](../architecture/profile-confirmed-readiness.md) derives saved physical totals after explicit Seller confirmation, with shipment-only edits, atomic assigned-capacity checks and separate Driver measurement provenance. Legacy measured readiness remains available; physical packages have no invented legacy-equivalent conversion. Migrations183–185 are applied; independent Rohan/hosted acceptance remains separate.

Current11 December [infrastructure bridge](../operations/prayaan-infra-cutover.md): canonical ledger/runtime/worker names use Prayaan; legacy role/view/locks/Vault entries remain for rolling compatibility. Storage copy is verified, but writer cutover and old-resource retirement await the coordinated13 December hosted release.

[Direct-bank Vendor integration](../architecture/vendor-direct-bank.md) is implemented across Profile, checkout, order detail and fulfilment. The app approves a pinned order version/total/quote set without a demo payment before issuing upfront GOODS instructions, and supports bound-carrier instructions after bank release only before pickup. Claims remain unconfirmed until the payee attests actual bank credit. Optional API fields and private receipt/scope/retry rules are in [the handoff](direct-bank-payment-handoff.md).

Vendor now uses [party-issued e-way records](party-eway-handoff.md) in order/fulfilment before trip assignment. Bind the returned cargo/Seller/Buyer context, choose server-listed generators, pin decision/upload revisions and keep failed intent recovery separate from replacement. Private signed transfer and manual review do not issue or officially verify a bill.

Current contact clients use [shipment contacts](shipment-contacts.md): private business defaults and explicit top-level deliveryContact, per-consignment snapshot display, owner-only version/timestamp guards and truthful missing/unverified/account-match labels. A saved geographic pin is separate from contact identity.

Current offer clients must use the [negotiated-products contract](negotiated-products-handoff.md): every immutable line and accepted version, selected business plus expectedVersion consent, honest simulation receipt state and explicit missing-unit reapproval. Withdrawal migration 171 is applied on canonical VT; matching hosted API/client artifacts remain required.

This is the shared contract for the **vendor web app**, **fleet-owner
dashboard**, and **driver mobile app**. The fresh `vt-api` deployment is the
single connected API target; local development can use `http://localhost:4000`.
The browser apps use same-origin Next.js `/api/*` proxies in the protected VT
preview. All three clients use Better Auth email sign-in and `/api/v1`
application routes. See [current project status](../status.md) before assuming
a client journey has been verified on the latest revision.

For exact adapters between the frontend models and database-backed API,
including paise conversion, negotiation feed, and inventory history, read
[model-adapters.md](model-adapters.md) alongside this guide.
For the request, response, permissions, and state rule of **every implemented
route**, use [endpoint-reference.md](endpoint-reference.md). Historical gap
audits are preserved under [`docs/archive/audits`](../archive/audits/).

## Current pilot versus legacy paths

The current [pooled-freight contract](../domain/pooled-freight.md) uses
Buyer-accepted VT cargo-share/road-distance prices, one travelling assignment
and one extra ready pickup. Sections describing carrier invitations/rate-card
estimates below apply to the still-supported legacy quote path. They are not
required Fleet bidding steps for the pilot. Current receipt readiness, audited
corrections and Driver session restoration take precedence over older handoff
examples. The internal Admin app is documented [separately](../apps/admin-web/overview.md).

## 1. Base URL, sessions, and response shape

Set one **public API-origin** environment value in each frontend to the local
API or current `vt-api` origin. Use the framework's exposed prefix:
`NEXT_PUBLIC_VT_API_BASE_URL` for Next.js,
`EXPO_PUBLIC_VT_API_BASE_URL` for Expo. Do not add `/api/v1` to it.
Use these paths:

- Health: `GET /health`; database readiness: `GET /ready`.
- Auth target: Vendor `/api/auth/vendor/...`, Fleet `/api/auth/fleet/...`,
  Driver `/api/auth/driver/...`. All three customer clients implement these scoped
  paths; `/api/auth/...` remains a compatibility path, including separate Admin auth.
- Business API: `/api/v1/...`.

Browser calls must use `credentials: "include"`. The session is an **HttpOnly
Better Auth cookie**, not a Supabase JWT. Do not put the Supabase publishable key
or service-role key into API request headers. Native/mobile clients must retain
the returned session credentials in the native secure credential store. The
Driver client sends its available bearer token and cookie on subsequent requests;
restore credentials/profile before operational routing. Never save a session cookie in browser localStorage.
The API sends `Cache-Control: private, no-store` on actor-specific `/api/v1`
responses and disables ETags; clear client query caches when switching accounts
or workspaces. Do not use an old `304` body as another actor's data.
The scoped target sends `X-VT-App: vendor|fleet|driver` with each business API
request. That header selects a server-recorded app session; it grants no role
or business permission. Hosted Next.js proxies must set their own fixed header,
forward only their matching `vt-vendor` or `vt-fleet` cookie, and reject a
browser-supplied conflicting scope. Their current proxy code forwards only
`better-auth` cookies and must change before auth-client paths change. See the
[session migration contract](../architecture/app-identity-context.md).

```ts
const API = process.env.NEXT_PUBLIC_VT_API_BASE_URL!; // use EXPO_PUBLIC_ in the driver app

export async function vtRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<{ data: T; page?: number; hasMore?: boolean }> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined) headers.set('Content-Type', 'application/json');
  const response = await fetch(`${API}${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });
  const body = await response.json();
  if (!response.ok) {
    const error = new Error(body.error?.message ?? `HTTP ${response.status}`);
    Object.assign(error, {
      status: response.status,
      code: body.error?.code,
      details: body.error?.details,
      requestId: response.headers.get('X-Request-ID'),
    });
    throw error;
  }
  return body as { data: T; page?: number; hasMore?: boolean };
}
```

Application success is `{ "data": ... }`; application failure is
`{ "error": { "code": "...", "message": "..." } }`, with optional validation
`details`. Better Auth endpoints use Better Auth's own response shape. Treat
`401` as signed out, `403` as a role/profile restriction, and `409` as a stale
state or conflict that needs refreshed data. Money fields returned from
PostgreSQL `bigint` columns are **decimal strings in INR paise**; parse with
`BigInt` or a decimal library, not floating point. PostgreSQL numeric quantities
may also arrive as strings. Dates are ISO timestamps. Do not assume all database
rows use camelCase; most returned fields use `snake_case`.
The helper returns the full application envelope so list endpoints can use
`page` and `hasMore`; call Better Auth endpoints with their own response
parser.

For every endpoint marked idempotent below, send a newly generated
`Idempotency-Key` of 8–120 characters per user action. Retrying the **same**
action uses the same key and identical body. A different body with that key
returns `409`. Preserve the key across network retries; never generate a new
key automatically after an uncertain timeout. Saved responses are additionally
bound to app/query context and the actor's current business/Driver permissions and effective fixed-roster Admin role.
A membership/role/capability, business suspension, Driver KYC/session or requested
trip-assignment change can return `409 IDEMPOTENCY_ACCESS_CHANGED`, including
historical responses saved before this protection. The original operation is
not rerun and its key is not released. Refresh the resource using current access;
never treat this response as proof that the previous action failed.
`REQUEST_IN_PROGRESS` retries use the same key. Both
`REQUEST_RECONCILIATION_REQUIRED` and `IDEMPOTENCY_ACCESS_CHANGED` require
resource reconciliation, preserving payload and key. The shared
`@vt/api-contract/mutation-outcome` helper classifies these uncertain outcomes.

For offline driver actions, persist each command with its original payload and
an `Idempotency-Key` before sending it. Send queued actions in trip order after
reconnection and reuse the same key on retries. The driver acknowledge, start,
evidence, load/unload, incident, exception, delivery, and handoff verification
routes accept optional replay keys; old online clients may omit them. Treat
`409 REQUEST_RECONCILIATION_REQUIRED` as an unknown committed outcome: refresh
the trip/assignment detail before taking another action. Location batches use
stable `clientEventId` values per ping and report inserted/replayed counts.
The phone owns the offline queue; the API cannot persist a command that never
reached it. Test this sequence on Android and iOS hardware before relying on
background delivery or location capture.

## 2. Authentication and onboarding

1. Any valid email can request a sign-in code. Fleet owners create driver
   records with both `phoneNumber` and `email` before driver activation.
2. On the scoped target, call `POST /api/auth/{app}/email-otp/send-verification-otp` with
   `{ "email": "owner@example.com", "type": "sign-in" }`.
3. Call `POST /api/auth/{app}/sign-in/email-otp` with
   `{ "email": "owner@example.com", "otp": "123456" }`. The field is
   `otp` for email sign-in. Store the resulting cookie through the platform
   cookie mechanism.
4. Call `GET /api/v1/app-context/{app}` with `X-VT-App: {app}` to resolve the
   authorized business or enrolled Driver. `GET /api/v1/me` returns only this
   app's business memberships under a scoped session; it is not a cross-app
   business picker. Pass the validated business ID in subsequent scoped calls.
   Multiple same-app eligible businesses require an explicit one-time choice.
5. A verified email user calls `POST /api/v1/businesses`:
   vendor `{ "name": "...", "kind": "VENDOR", "capabilities": ["BUYER",
"SELLER"] }` (either vendor capability may be omitted), or fleet
   `{ "name": "...", "kind": "FLEET_OWNER", "capabilities": ["FLEET_OPERATOR"] }`.
6. Profile name: `PATCH /api/v1/me/profile` with `{ "displayName": "..." }`.

Ordinary sign-out calls `/api/auth/{app}/sign-out` and clears only that app's
private query cache, drafts, remembered context and in-flight generation.
Signing out Vendor must not revoke Fleet or Driver. Vendor, Fleet and Driver
now implement scoped clients. Rohan's real simultaneous browser/native
acceptance remains open; implementation tests do not certify hosted behavior.

Driver first login differs: the fleet owner creates the driver, then calls
`POST /api/v1/drivers/:driverId/activation-code`. The driver first calls the
**public** `POST /api/v1/driver/activation-challenge` with registered `email`
and the 32-character activation `code`, completes email OTP, then calls
`POST /api/v1/driver/activate` with the same activation code. Later logins use
email OTP. The first driver request binds the new session automatically;
`POST /api/v1/driver/session` is also available explicitly. Only the newest
bound driver session can use driver routes. Phone remains the driver's
operational contact.

An operator can migrate an existing phone account without changing its user
ID: `npm run --workspace=@vt/api provision-email owner@example.com
+91XXXXXXXXXX`. This marks the email unverified and revokes previous sessions;
the next email OTP sign-in verifies it. Pending drivers can get an email via
`PATCH /api/v1/drivers/:driverId/email`. The old phone OTP route remains for
development and existing local tests, but production phone delivery is disabled.

Each frontend must verify its own cookie handling and login flow in preview
before promotion. SMTP credentials stay on the API server; no frontend needs
or receives them.

## 3. Vendor frontend

The vendor workspace can have `BUYER`, `SELLER`, or both capabilities. The
backend enforces these per business ID. Build each screen from the selected
workspace rather than assuming every vendor has both.

| Screen / action     | Routes                                                                                                                                                                                                                                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Reference selectors | `GET /reference/units`, `/commodity-categories`, `/commodities`, `/packaging`, `/vehicle-categories`, `/vehicle-models`                                                                                                                                                                                                        |
| Browse and cart     | `GET /lots`, `GET /lots/:lotId`, `GET /cart?businessId=...`, `PUT/DELETE /cart/items/:lotId`                                                                                                                                                                                                                                   |
| Seller catalogue    | `GET /lots/mine?businessId=...`, `POST /lots`, `POST /lots/:lotId/publish`, `/quantity`, `/price`, `/pause`, `/archive`, `GET /lots/:lotId/stock`, `GET /lots/:lotId/prices`, `GET /price-change-quota?businessId=...`                                                                                                         |
| RFQ buyer/seller    | `POST /rfqs`, `GET /rfqs/mine?businessId=...`, `GET /rfqs/open?businessId=...`, `GET /rfqs/:rfqId`, `POST /rfqs/:rfqId/publish`, `/bids`, `/award`, `/close`, `/cancel`, `/convert-to-order`                                                                                                                                   |
| Private offers      | `POST /offers`, `GET /offers/open?businessId=...` (buyer inbox), `GET /offers/mine?businessId=...` or `/offers?businessId=...`, `GET /offers/:offerId`, `GET/POST /offers/:offerId/messages`, `POST /offers/:offerId/publish`, `/respond`, `/withdraw`, `/convert-to-order`                                                    |
| Orders and freight  | `POST /orders`, `GET /orders`, `GET /orders/:orderId`, `POST /orders/:orderId/freight-quote-invitations`, `GET /freight-quote-invitations`, `POST /freight-quote-invitations/:invitationId/quotes`, `GET /orders/:orderId/freight-estimates`, `POST /orders/:orderId/accept-freight`                                           |
| Fulfilment          | `POST /consignments/:id/ready`, `POST /transport-requests`, `GET /trips/:tripId`, `GET /trips/:tripId/change-approvals`, `POST /trips/:tripId/change-approvals/:approvalId/approve` or `/reject` (affected business owner), `POST /consignments/:id/cancel` (pre-loading only), `POST /trips/:tripId/confirm-delivery` (buyer) |
| Demo commercial     | `POST /subscriptions/demo`, `GET /subscriptions/current`, `POST /orders/:orderId/payments/demo`, `GET /notifications`, `POST /notifications/:id/read`, `POST /notifications/read-all`                                                                                                                                          |

Order create example (idempotent):

```json
{
  "buyerBusinessId": "<uuid>",
  "items": [{ "lotId": "<uuid>", "quantity": 2 }],
  "destination": { "city": "Jodhpur", "address": "Buyer delivery address" }
}
```

Cart contents are drafts. The order route rechecks listing price and stock and
returns a fresh server-calculated amount. An RFQ award or offer acceptance does
**not** reserve stock; only `convert-to-order` does. RFQs without a `lotId` on
every item are not convertible to a stock order. Offers contain 1–20 distinct
published lots from one seller, including the anchor `lotId`. Seller offers
are private to the named buyer, and counteroffers alternate
between the parties. Display the version and terms from `GET /offers/:offerId`
before accepting. Acceptance needs no email action code; the server still
checks the current offer state and stock. Use the
server-returned order and consignment IDs for the
freight and transport flow.

After conversion, `GET /offers/mine?businessId=...`, its `/offers` alias, and
`GET /offers/:offerId` expose `orderId`, `orderStatus`, `paymentStatus`, and
`advancePaymentRecord`. The seller's `GET /orders` and `GET /orders/:orderId`
also include `offer_id` to link the invoice back to the negotiation. Use
`paymentStatus:"ADVANCE_PAID_DEMO"` only for a simulated successful advance;
`NO_ORDER` and `AWAITING_ADVANCE` are distinct states. A cancelled order reports
`ORDER_CANCELLED` even if it previously had a successful demo payment. The
offer's `advanceDueMinor` covers negotiated goods, while
`orderAdvanceDueMinor` includes accepted order freight.

Conversation messages are stored by `POST /offers/:offerId/messages` with
`{ "message": "..." }` and an `Idempotency-Key`. Supply `businessId` when the
signed-in user belongs to both offer businesses. `GET /offers/:offerId` includes
the latest 50 messages; `GET /offers/:offerId/messages?limit=50&before=<uuid>`
pages backward through history. Display `versions[]` and `responses[]` as
formal commercial events alongside `messages[]`; a chat message does not
counter or accept an offer. Poll for updates until a live transport is added.

Demo payment methods and freight estimates are simulations; label them as
such in the UI. Prices and freight quotes must come from the server response.

Common vendor request bodies (each label is a separate `/api/v1` request):

```text
POST /lots
{ "sellerBusinessId": "<seller>", "title": "Wheat", "unitCode": "KG",
  "askingPriceMinor": 27000, "availableQty": 5000, "minimumOrderQty": 800 }

POST /consignments/<id>/ready
{ "origin": { "city": "Jaipur" }, "weightKg": 5000, "volumeM3": 30,
  "packageEquivalent": 40, "packageCount": 40 }

POST /transport-requests
{ "consignmentId": "<id>", "fleetBusinessId": "<fleet>" }
```

Connected checkout creates the order and then records the demo advance in the
same dialog. The displayed pre-payment amount is a preview; use the API payment
receipt for the actual amount. After placing an order, the buyer can also
record the demo advance from the order page if checkout was interrupted.
It is 20% of goods plus charges and any freight already accepted; missing
quotes contribute zero. The buyer can invite a fleet before or after this
advance with
`POST /orders/:id/freight-quote-invitations` and `{ "fleetBusinessId": "<uuid>" }`.
The fleet reads `GET /freight-quote-invitations?fleetBusinessId=<uuid>` and
submits `{ "amountMinor": "155000", "terms": "Pickup and delivery included",
"expiresAt": "<ISO date>" }` to
`POST /freight-quote-invitations/:invitationId/quotes`. The buyer reviews the
fixed amount, terms, expiry, and carrier, then calls
`POST /orders/:id/accept-freight` with one current carrier quote ID per
consignment. Demo estimates cannot be accepted for payment. A carrier revision
supersedes its prior quote and requires fresh buyer acceptance.
Demo payment takes `{ "purpose": "ADVANCE", "method": "UPI_SIMULATED" }` for the
open marketplace, or adds `"fleetBusinessId":"<approved fleet UUID>"` to
target one carrier for the current demo flow,
then `BALANCE` after delivery. RFQ creation takes `buyerBusinessId`,
`responseDueAt`, and `items[]` with `title`, `quantity`, `unitCode`, and
optional `lotId`. An offer takes `lotId`, `buyerBusinessId`, `validUntil`,
and 1–20 `items[]` entries with `lotId`, `quantity`, and `unitPriceMinor`.
After a carrier revision before advance, show the pending quote and offer buyer
reacceptance. The goods advance can proceed without it. A new carrier quote
accepted after advance increases the remaining balance without changing the
recorded advance. The first seller pickup code closes the legacy quote window; planning alone does not.
Ordinary planning can precede physical readiness and freight acceptance;
pickup still requires the applicable accepted freight, payment, seller code
and readiness. A new on-route insertion has its own stricter current preview/
claim requirements. Never treat a legacy planning example as permission to
skip the [pilot checks](../domain/pooled-freight.md).
The payment response returns `transportRequests[]`; each selected fleet member
receives a `TRANSPORT_REQUEST_CREATED` inbox notification after the outbox
worker runs. Without `fleetBusinessId`, the response says
`dispatchStatus:"OPEN_POOL"` and each request has `owner_business_id:null`.
Fleet owners can list every open pool request, including `PENDING` cargo,
through `GET /transport-requests?businessId=...` without first registering a
corridor. `POST /fleet/corridors` remains available for service-area data.
Use actual administrative cities in both the booked consignment and fleet
corridor. Keep a market or loading-yard name in `locationName` or `address`,
and never mark corridor setup complete after a failed request. Do not create
placeholder city pairs when the fleet page loads.
An owner opens `GET /transport-requests/:requestId` and claims via `POST /trips`
with `fleetBusinessId`; a competing claim receives `409` or `404`. `SUCCEEDED_DEMO`
is proof of a simulated payment only, not escrow or bank settlement.

Send selected `businessId` on order list/detail reads; the API checks membership and
restricts the projection even when an actor belongs to buyer and seller businesses.
Seller `GET /orders/:orderId` includes only seller-scoped `items[]` and
`consignments[]`, with `financialScope:SELLER_GOODS`. Whole-order payment history
is empty, receipt fields and `paymentSummary` are null, and order/consignment
`advance_due_minor` is null. Goods subtotal is a receivable, not a credited balance.
Buyer `financialScope:BUYER_ORDER` retains whole-order demo records and a server
`paymentSummary`. Use its exact paise-string `remainingMinor`/`balanceDueMinor`;
never subtract an advance schedule as if it were a receipt or derive a seller
allocation. No receipt and a zero receipt are distinct; inconsistent or missing
summary means unavailable. Direct-bank records remain separately party-scoped.
[Financial scope policy](../architecture/order-financial-scope.md).

Order and consignment `freightView` distinguish WITHHELD, UNKNOWN, ESTIMATED,
ACCEPTED and NOT_REQUIRED. Amounts/quote IDs are null when withheld or unknown;
a known zero requires an explicit accepted quote. Raw `freight_total_minor` is
accepted-only or null. Display a proposal separately. Buyer `landedTotalMinor`
requires every active component to be accepted and reconciled, while `total_minor`
remains the labelled historical order record. Seller goods total is a receivable,
not a buyer landed total. Missing legacy state is unknown, never free freight.
[Freight policy](../architecture/order-freight-visibility.md).

Offer list/detail responses
include `termsSnapshot`, `items[]`, `advanceDueMinor`, and single-item
`agreedQuantity`/`agreedUnitPriceMinor`; render every snapshot item for a
multi-item proforma and divide paise by 100 only at display time.

### Ecommerce implementation sequence

1. On sign-in, load `/me` and `/verification-mode`; select a `BUYER` or
   `SELLER` business from the returned memberships. Keep the selected business
   ID in client state, and include it where a route requires `businessId`.
2. Sellers load reference selectors, create a lot with an `originLocation`
   containing at least its pickup city, buy the demo subscription, and publish.
   Use signed listing image upload intents and their `complete` route for
   private images. Use stock and price command routes, then refetch the lot and
   IST-day quota after each edit.
3. Buyers show server listing prices and cart drafts. Create an order, or
   accept a multi-item offer and convert it to an order. A chat bubble is not
   a formal offer response. `ACCEPT` needs no action code. Read the resulting
   order ID and consignment IDs from the response.
4. Read `GET /orders/:id/payment-readiness`; a missing quote is informational.
   Request and accept carrier quotes when available. The advance is
   **20% of goods plus 100% of already accepted freight and charges**. Use the returned
   `advance_due_minor`; do not recalculate it from `total_minor`.
5. Post demo `ADVANCE` payment with a stable idempotency key. Refresh
   `GET /orders/:id` and use `paymentRecords[]`, `advancePaymentRecord`, and
   `journey[]` for invoice and transport views. The default payment creates
   open-pool requests; the buyer does not need to select a fleet.
6. Seller readiness is a later warehouse milestone. The seller may mark the
   consignment ready after a fleet has planned a trip. The buyer can poll
   `GET /orders/:id/tracking`; it exposes approximate position only. For a
   single-cargo trip use its exact receipt PIN; pooled/split cargo uses exact consignment/drop routes. Successful assigned-Driver verification is final receipt without another carrier CONFIRM_DELIVERY email action. Pay demo `BALANCE` only
   after delivery; refresh `paymentRecords[]` again.

For a consignment invoice use that consignment's nested `items[]` and
`goods_subtotal_minor`, `freight_total_minor`, `total_minor`, and
`advance_due_minor`. The latest order `advancePaymentRecord` is a **whole-order**
demo payment, not a seller-specific escrow transfer. Draft tax invoices use
`POST /orders/:id/invoice-drafts`, then the stored HTML/PDF routes; label them
`UNVERIFIED_DRAFT`. A seller can opt into on-demand supply or self-dispatch,
which have separate commands in the endpoint reference.

## 4. Fleet-owner frontend

Fleet owner workspaces use `FLEET_OPERATOR`. The owner creates vehicles and
drivers, sets a standing truck for each driver, reviews transport requests,
plans route legs, and assigns the trip's actual driver and vehicle.

| Screen / action        | Routes                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Fleet resources        | `POST/GET /vehicles`, `GET/PATCH/DELETE /vehicles/:vehicleId`, `PATCH /vehicles/:vehicleId/availability`; `POST/GET /drivers`, `GET/PATCH/DELETE /drivers/:driverId`, `PATCH /drivers/:driverId/email`, `PATCH /drivers/:driverId/standing-vehicle`, `POST /drivers/:driverId/activation-code`                                                                                                                                                                                 |
| Vehicle compliance     | Private document intents, upload completion, metadata/download; only independent Admin document/entity routes decide verification. Fleet document-review compatibility endpoint returns 410.                                                                                                                                                                                                                                                                                   |
| Verification authority | `GET /verification-mode` reports strict Admin review; final document/entity decisions belong to `/platform/document-reviews/*` and `/platform/verifications/*`. Fleet self-approval endpoints return 410.                                                                                                                                                                                                                                                                      |
| Incoming work          | `GET/POST /fleet/corridors`, `PATCH /fleet/corridors/:corridorId`, `DELETE /fleet/corridors/:corridorId?businessId=...&expectedVersion=...`, `GET /fleet/corridors/:corridorId/road-route?businessId=...`, `GET /transport-requests?businessId=...`, `GET /transport-requests/:requestId`, `POST /transport-requests/:requestId/reject`, `GET /trips?businessId=...`, `GET /trips/:tripId`, `GET /assignments?businessId=...`, `GET /assignments/:assignmentId?businessId=...` |
| Billing and dashboard  | `POST /subscriptions/demo` (owner), `GET /subscriptions?businessId=...`, `GET /subscriptions/current?businessId=...`, `GET /subscriptions/transactions?businessId=...`, `GET /fleet/metrics?businessId=...`, `GET /notifications`, `PATCH /notifications/:id/read`                                                                                                                                                                                                             |
| Dispatch               | `POST /rate-cards/demo`, `POST /trips`, `POST /trips/:tripId/consignments`, `POST /trips/:tripId/route/demo`, `POST /trips/:tripId/assign`, `/reassign`, `POST /assignments/:assignmentId/cancel`                                                                                                                                                                                                                                                                              |
| Execution review       | `GET /trips/:tripId/load-events`, `GET /consignments/:consignmentId/load-events`, `POST /trips/:tripId/load-events/:eventId/resolve`, `GET /trips/:tripId/exceptions`, `POST /trips/:tripId/exceptions/:exceptionId/resolve`, `GET /trips/:tripId/change-approvals`, `GET /trips/:tripId/location`, incident routes                                                                                                                                                            |

`drivers.status` is account status; `drivers.duty_status` is shift status.
New/activated drivers begin `off_duty`; assignment requires `on_duty`. A
standing `assigned_vehicle_id` is independent of a trip assignment. The
driver dashboard chooses the trip vehicle while a live assignment exists.
The [driver duty contract](../domain/driver-duty-and-vehicle.md) covers exact
transitions. Owners cannot set a driver `on_trip` through the duty endpoint.

Fleet owners buy the same 30-day `BUSINESS_MONTHLY_DEMO` plan as vendors through
`POST /subscriptions/demo` with `{ "businessId": "<fleet>", "method": "UPI_SIMULATED" }`
and an `Idempotency-Key`. Use `GET /subscriptions/current?businessId=...` to
show the active date range. Creating a trip, attaching another consignment,
planning its route, and assigning a driver require an active plan; they return
`409 SUBSCRIPTION_REQUIRED` after expiry. Onboarding and completing or
recovering a trip already in progress remain available. The demo payment moves no money.

For a simulated vehicle review, upload RC, fitness certificate, insurance, and
PUC separately. Each upload intent accepts a PDF/JPEG/PNG file up to 10 MiB and
returns a private signed `PUT` URL. Call `POST /documents/:id/complete` after
upload; the server checks the stored object's exact MIME and size. A fleet
business owner can then call `PATCH /documents/:id/verification` with
`{"status":"VERIFIED"}` or `{"status":"REJECTED","rejectionReason":"..."}`.
The approval response deliberately says `DEMO_VERIFIED`; it does not mean
official verification. The latest record of each required kind must be
demo approved and unexpired before a new trip assignment or vehicle
reassignment. `GET /documents` returns metadata and status; use
`GET /documents/:id/download` for a five-minute private read URL. Uploading a
replacement puts the vehicle back into pending review until all current
documents pass. National permit records are supported but do not gate every
trip. Set `VERIFICATION_MODE=simulated` for this flow in a demo deployment.
The [vehicle compliance contract](../domain/vehicle-compliance.md) gives the exact
sequence and explains the simulated decision boundary.

Trip creation, assignment, and reassignment are idempotent. A planned route
is required before assignment. Replacement preserves assignment history and
requires the replacement driver to acknowledge. The owner can review weight
or package count variances; a loading resolution checks capacity on each
planned leg. A replacement during `IN_PROGRESS` creates approval requests for
the distinct buyer/seller businesses on that trip. Show
`GET /trips/:tripId/change-approvals` and wait for each affected business owner
to call `POST /trips/:tripId/change-approvals/:approvalId/approve` after the
new driver acknowledges, or `/reject` with a reason. A rejected replacement
stays blocked until the fleet makes another assignment and its approvals pass.
Delivery and breakdown/unavailability resolution are blocked while approvals
remain pending or rejected. Freight price, ETA, and document
changes need their own approval workflow and must not be presented as covered
by this assignment approval.

Driver/Vehicle approval is [Admin-only](../architecture/admin-entity-verification.md). Fleet and Driver submit evidence and show Pending Admin Verification. Current required document reviews and a separate independent Admin entity decision are required. The four retired approval endpoints return 410 regardless of old simulation flags. Human review does not establish government or issuer authenticity.

The dispatch payload sequence is:

```text
POST /trips                 { requestId, fleetBusinessId, plannedStartAt, plannedEndAt } // fleetBusinessId required for pool
POST /trips/:id/route/demo  { vehicleId, rateCardId,
                              stops: [{kind, address}, ...],
                              legs: [{distanceM, tollsMinor, consignmentIds}, ...] }
POST /trips/:id/assign      { driverId, vehicleId }
POST /trips/:id/reassign    { currentAssignmentId, driverId, vehicleId, reason }
```

Each line is a separate `/api/v1` request. Use ISO timestamps with offsets;
one leg is required between each adjacent pair of stops.

### Fleet dashboard implementation sequence

1. Select the `FLEET_OPERATOR` workspace from `/me`, buy its demo plan, and
   optionally configure exact confirmed OPERATING_BASE selections and directed coverage in Fleet `/service-areas` through `/fleet/corridors`. Legacy city pairs are not confirmed gates. Refresh
   `GET /transport-requests?businessId=...` and `/notifications`; an open pool
   request can appear while cargo is `PENDING`. `GET /notifications/stream` can
   reduce polling, but always refetch the canonical request after an event.
2. Open `GET /transport-requests/:requestId`. It exposes booking and cargo
   readiness separately. The operator may accept an open request with
   `POST /transport-requests/:requestId/accept`, or atomically claim and plan
   it using `POST /trips`. Competing claims can return `409` or disappear from
   this operator's pool. Do not gate planning on seller readiness.
3. For pooling, attach additional requests before planning the route. Build
   stops and legs with `/trips/:id/route/demo`; when cargo measurements are
   still pending, send `provisionalCargo` or handle `CAPACITY_INCOMPLETE`.
   Road-route estimates may help display ETA, but ORS `driving-car` results
   have `truckSafe:false` and are not a truck suitability approval.
4. Create and review synthetic RC, fitness, insurance and PUC documents,
   then assign an active, on-duty, independently Admin-approved Driver and an
   eligible Admin-verified vehicle. Synthetic evidence does not prove official
   identity or document authenticity.
   The driver acknowledges. The seller later marks cargo ready and issues the
   pickup code. Do not show trip departure as available until every assigned
   consignment has passed pickup verification.
5. During execution, show load-event line quantities, exception state,
   reassignment approvals, and the latest fleet-visible location. A variance
   or open exception must be resolved before delivery. A mid-trip replacement
   needs affected buyer/seller owner approvals after the new driver
   acknowledges. Refresh the trip after every action.

The `TRANSPORT_REQUEST_AVAILABLE` inbox event is sent only to fleets with a
matching registered corridor; the open request list is visible to every active
fleet regardless of corridor. The worker writes notifications asynchronously;
the request list is the authoritative immediate view. Dashboard counts and
in-app notifications work without Expo push or Supabase Realtime. A fresh
deployment must configure and verify exactly one worker scheduler.

## 5. Driver frontend

Use `GET /driver/dashboard` on landing. It returns `driver.status`,
`dutyStatus`, `dutyStatusUpdatedAt`, `standingVehicle`, `activeAssignment`,
and `displayVehicle` (`source` is `STANDING_ASSIGNMENT` or
`TRIP_ASSIGNMENT`). The truck metadata is available before a trip, but **live
telematics is not connected**.

| Screen / action         | Routes                                                                                                                                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shift state             | `PUT /driver/duty-status` with `on_duty`, `off_duty`, or `break`; `on_trip` is server controlled                                                                                                               |
| Work list               | `GET /driver/assignments`, `GET /driver/trips`, `GET /trips/:tripId`                                                                                                                                           |
| Accept and execute      | `POST /driver/assignments/:assignmentId/acknowledge`, `POST /driver/trips/:tripId/start`                                                                                                                       |
| Evidence                | `POST /driver/trips/:tripId/media-upload-intents`, upload directly to returned Storage `signedUrl`, `POST /driver/media/:mediaAssetId/complete`, then `POST /driver/trips/:tripId/evidence`                    |
| Cargo and delivery      | `POST /driver/trips/:tripId/load-events`, `POST /driver/trips/:tripId/incidents`, `POST /driver/trips/:tripId/exceptions`, `GET /driver/trips/:tripId/exceptions`, `POST /driver/trips/:tripId/deliver`        |
| Position                | `POST /driver/trips/:tripId/location/batch`, `GET /driver/trips/:tripId/location`                                                                                                                              |
| Driver verification     | Private upload intents, upload completion and `/driver/submit-kyc`; Pending Admin Verification until independent document reviews and explicit Admin entity approval. No timer, skip or self-approval request. |
| On-site handoff         | Buyer `POST /trips/:tripId/delivery-code`, driver `POST /driver/trips/:tripId/verify-delivery-otp`, then buyer final confirmation                                                                              |
| Demo transport document | `GET /driver/trips/:tripId/eway-bills`, `GET /consignments/:id/eway-bill`; fleet or assigned driver can update demo vehicle                                                                                    |

Use the [driver demo workflow guide](../domain/driver-demo-workflows.md) for
the exact upload, handoff, and demo document sequence. The fleet review reads
submitted synthetic images through `GET /drivers/:driverId/kyc-documents`.

Set `on_duty` before assignment. Trip start changes duty to `on_trip`;
delivery submission returns it to `on_duty`. If a loading/unloading actual
differs from the planned weight or package count, the event is
`REVIEW_REQUIRED` and the fleet owner must resolve it before delivery. This
also applies when any order-line actual quantity differs from its plan.
Evidence upload accepts JPEG or PNG, maximum 6 MB. After the signed upload,
call `complete`; use the resulting ready media ID to create an evidence record
of kind `LOADING`, `UNLOADING`, `DELIVERY`, or `INCIDENT`. Load events require
matching evidence and `LOAD` before `UNLOAD`. Delivery requires delivery
evidence and resolved unloading events.

For `POST /driver/trips/:tripId/load-events`, send
`{ "consignmentId": "<id>", "kind": "LOAD", "actualWeightKg": 4900,
"actualPackageCount": 40, "evidenceId": "<loading-evidence-id>" }`;
Include `"items": [{ "orderItemId": "<id>", "actualQuantity": 800 }]` with
one entry per order line when a consignment has multiple lines. Find line IDs
in the order detail. One-line legacy clients may omit this field. The API
retains the planned and actual quantity on each line for audit; resolving an
operational variance does not change the commercial order amount.
Use `UNLOAD` and unloading evidence at drop-off. Delivery submission takes
`{ "evidenceId": "<delivery-evidence-id>" }`.
At delivery, `UNLOAD` compares line quantities, weight and packages with the
**actual recorded LOAD**, even when the pickup discrepancy remains under review.
Ordered 20 / loaded 10 / unloaded 10 can be recorded without resolving the
pickup report; loaded 10 / unloaded 8 still requires transit/unload review.
The original LOAD status/note/assessment remain visible to Fleet, Buyer and
Seller. Receiver-code readiness requires an existing recorded/resolved UNLOAD,
complete lines and ready cargo/signed-proof media; it does not approve the
pickup shortage or rewrite commercial amounts. Migration 170 is applied on canonical VT; use the matching merged API. See [verification](../testing/unload-variance-2026-12-11.md).

Send up to 50 location samples per batch with stable `clientEventId` UUIDs.
Each sample needs latitude, longitude, accuracyM and capturedAt; it must be
captured within 24 hours. Duplicate identical events replay safely. Only the
assigned driver and fleet may read the latest raw position. Points expire
seven days after capture; the worker purges expired rows. Once delivery is
submitted, only queued samples captured before submission can be replayed.

### Driver app implementation sequence

1. The fleet first creates the driver with email and phone, then shares the
   activation code privately. Call `/driver/activation-challenge`, complete
   email OTP sign-in, and call `/driver/activate`. Keep Better Auth's returned
   cookie in the native secure cookie jar. A new login replaces the old bound
   driver session; clear local account state on `403` session replacement.
2. Load `/driver/dashboard` and `/verification-mode`. Upload controlled Aadhaar-front and driving-licence images, complete and submit the actual asset IDs. Wait for independent Admin document reviews and explicit Driver entity approval, then refresh server status. Legacy DEMO and SUBMITTED do not grant access.
3. Set `on_duty`, fetch assignments, acknowledge within the deadline, and
   inspect the trip's consignments. The seller may still be packaging cargo.
   For **each** consignment, wait for `is_cargo_ready`, obtain the seller's
   on-site pickup code, and call
   `/driver/trips/:tripId/consignments/:consignmentId/verify-pickup-otp`.
   `409 CARGO_NOT_READY` means keep the assignment and wait; retry after the
   seller marks it ready. Start the trip only after all pickups are verified.
4. Upload and complete evidence media before referencing it in a `LOAD`,
   `UNLOAD`, or delivery action. Send item-level actual quantities when a
   consignment has multiple order lines. Surface `REVIEW_REQUIRED` and wait
   for fleet resolution. Record exceptions during a trip and wait for their
   resolution before delivery submission.
5. Persist offline commands and their idempotency keys on the device before
   sending. Replay them in trip order, then reconcile any uncertain outcome
   by refetching the trip. Register an Expo token through `/driver/push-devices`
   only after the backend enables push; revoke it before account switching or
   logout. Until then, use the dashboard, assignments, and notification reads.
6. Submit delivery evidence. For one buyer use the trip delivery-code and
   driver verification routes; for pooled trips use the per-consignment
   delivery-code and verification routes. Buyer confirmation follows in the
   ecommerce client. The driver cannot complete that buyer step.

When Turnstile enforcement is enabled, native clients load
`GET /api/auth/turnstile-challenge` in a WebView and pass its one-time token as
`turnstileToken` in the email OTP request. The route is 404 while enforcement
is disabled. Accept bridge messages only while the WebView is at the API
origin; never persist the challenge token.

## 6. Deploying the API

For local frontend integration first: copy `apps/api/.env.example` to
`apps/api/.env`, use an approved development database, apply migrations,
and set `WEB_ORIGIN` plus `WEB_ORIGINS` for any nonlocal browser origins.
Local browser clients on any valid port of `localhost`, `127.0.0.1`, or `[::1]`
are allowed automatically. Configured web hosts also accept every valid port
for their configured scheme. Run `npm run dev`
and `npm run worker` in separate terminals. With
`EMAIL_OTP_MODE=smtp` and valid SMTP settings, email OTPs arrive in the recipient
inbox. On a physical driver device, use the computer's reachable LAN URL rather
than `localhost`, and configure the matching API/auth origin for that test.

The fresh **`vt-api`** project already exists. It uses Root Directory
`apps/api`, Node.js 26, and the repository npm workspace install.
Use `npm run build:api` from the repository root. Do **not** run `migrate apply`
in a hosting build: apply migrations once from a trusted operator environment
before deploying.

Set these server-side environment variables for the API project:

| Variable                                                                | Use                                                                                                                                      |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                                                          | Owner connection for Better Auth and system jobs; keep server only.                                                                      |
| `RUNTIME_DATABASE_URL`                                                  | Dedicated `prayaan_api` PostgreSQL connection for request paths. Required in production.                                                 |
| `BETTER_AUTH_SECRET`                                                    | Stable random secret, at least 32 characters.                                                                                            |
| `BETTER_AUTH_URL`                                                       | Exact deployed API origin, such as `https://api.example.com`.                                                                            |
| `WEB_ORIGIN`                                                            | Primary browser frontend origin; its scheme and host are trusted on every usable port.                                                   |
| `WEB_ORIGINS`                                                           | Comma-separated additional browser origins for other frontends. No trailing paths; each scheme and host is trusted on every usable port. |
| `DRIVER_ACTIVATION_PEPPER`                                              | Stable random secret, at least 32 characters.                                                                                            |
| `NODE_ENV` / `OTP_MODE`                                                 | `production` / `disabled`; phone OTP is unavailable in production.                                                                       |
| `EMAIL_OTP_MODE`                                                        | `smtp` for sign-in and action confirmations in every environment.                                                                        |
| `SMTP_HOST`, `SMTP_PORT`                                                | SMTP host and port (usually TLS on 465 or STARTTLS on 587).                                                                              |
| `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`                               | Server-only SMTP auth and verified sender address.                                                                                       |
| `VERIFICATION_MODE`                                                     | Legacy compatibility setting; confers no Driver/Vehicle approval or dispatch authority. Use the Admin verification workflow.             |
| `EWAY_BILL_MODE`                                                        | `disabled` by default. Set `simulated` for clearly labelled demo e-way bill records. No official e-way bill is issued.                   |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `STORAGE_BUCKET`           | Private media upload integration; service key stays server only.                                                                         |
| `CRON_SECRET`                                                           | Random 16+ character secret only if invoking the bounded worker endpoint.                                                                |
| `WORKER_PUBLIC_URL`, `CRON_SECRET`                                      | Current bounded worker schedule. Supabase Cron calls the authenticated internal endpoint; the public URL is the exact HTTPS API origin.  |
| `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY`, `QSTASH_TOKEN` | Optional QStash alternative; do not configure it as a second simultaneous scheduler. The token is operator-only.                         |

### Browser origins and CORS

The API applies CORS before auth and routing, including `OPTIONS` preflights for
every endpoint. No hosted origin is hard-coded; configure fresh frontend
origins through `WEB_ORIGIN` and `WEB_ORIGINS`.
HTTP and HTTPS browser origins on every usable port (1–65535) of `localhost`,
`127.0.0.1`, or `[::1]` are allowed automatically by both CORS and Better Auth.
The configured web hosts also accept every usable port with their configured
scheme. This
includes Next.js, Expo web, and other local development servers without adding
each port to the environment. `WEB_ORIGIN` and each comma-separated
`WEB_ORIGINS` value must be any other
**frontend browser origin** (scheme and host, with port if present), not an API
path. The API origin from `BETTER_AUTH_URL` is also allowed automatically.
Set `BETTER_AUTH_URL` to the actual deployed **API** origin; do not point it at
the frontend if they are separate projects. Add the deployed vendor and fleet
frontend origins to `WEB_ORIGIN` and `WEB_ORIGINS`, and redeploy after changing
environment variables. The driver native app does not use
browser CORS.

This rule runs in the hosted API process as well as locally. The hosting
provider does not need a port allowlist. A frontend host that is not configured still
needs an entry in `WEB_ORIGIN` or `WEB_ORIGINS`; any usable port on that host
will work.

Send browser requests with `credentials: "include"`; credentialed CORS returns
the exact allowed origin, so `*` cannot be used. On the HTTPS API, Better Auth
issues `Secure; SameSite=None` session cookies for a cross-site local web
client. Native clients should preserve the cookie name returned by sign-in;
the API also accepts the older unprefixed cookie name by validating the same
signed token. Browser code cannot manually set a `Cookie` request header.
Some browsers block third-party cookies even with these settings; use a
same-origin API proxy in that case. Check a preflight with:

```sh
curl -i -X OPTIONS "${VT_API_URL:-http://localhost:4000}/api/v1/driver/dashboard" \
  -H 'Origin: http://localhost:43219' \
  -H 'Access-Control-Request-Method: GET'
```

Expect HTTP 204, `Access-Control-Allow-Origin: http://localhost:43219`,
and `Access-Control-Allow-Credentials: true`. Repeat the probe after each
deployment before testing a browser client.
If `/health` itself returns
Vercel `FUNCTION_INVOCATION_FAILED` (500) on the API project, the function did
not reach Express; inspect Vercel function logs and required production
environment variables before debugging CORS.

Use the Supabase **transaction pooler** (typically port `6543`) for
`RUNTIME_DATABASE_URL`: the API sets actor identity inside each transaction.
Use the **session pooler** (typically port `5432`) for `DATABASE_URL` because
the Better Auth connection uses a startup `search_path` and the worker may use
session-level behavior. Copy both URLs from the Supabase project's Connect
dialog; do not guess hostnames. Verify that the runtime URL authenticates as
`prayaan_api`. The API reduces per-instance pool sizes on Vercel, but
concurrent function instances still consume database connections. Never expose either database URL, the service
role key, or activation pepper to any frontend. The publishable Supabase key
does not replace the backend's Better Auth session.

For browser cookie auth, put the API and web frontends on subdomains of one
site where possible, for example `api.example.com`, `vendor.example.com`, and
`fleet.example.com`; call the API with `credentials: "include"`. If the three
frontends stay on separate `vercel.app` sites, browsers may block the API
cookie as third-party. Proxy `/api/*` through each frontend's own domain or
use shared custom domains, then test login in Safari and Chrome. Keep
`WEB_ORIGIN(S)` and Better Auth trusted origins synchronized for nonlocal
browser hosts. Both gates accept every usable port on those hosts and on local
loopback addresses.

### Background work

The API's outbox notifications, acknowledgement expiry, RFQ expiry, retention,
and integration jobs need a worker. A continuously looping `npm run worker`
process does **not** live inside a serverless Express function. Configure either
a persistent worker or one authenticated bounded scheduler. The current VT
target uses Supabase Cron and the `/internal/worker/tick` path; QStash is an
optional alternative through `/internal/qstash/worker/tick`. Frontend screens should read canonical resources
immediately after actions and treat the notification bell as a secondary signal.
Monitor missed ticks and failed jobs, and never configure two schedulers for the
same worker.

### Deployment verification

For each new revision of the protected VT target, check health/readiness, CORS or native cookie
handling, `GET /api/v1/me`, and a role-specific read. Then test a signed Storage
upload, one bounded worker tick, and one cross-client order journey.
If using simulated verification, check `GET /api/v1/verification-mode`, mark
one fleet-owned driver and vehicle via their demo endpoints, and complete a
test trip assignment. Confirm that all three clients show the simulation
notice and `DEMO` statuses.

## 7. Current integration boundaries

### What each client should wire now

| Backend capability                               | Frontend use                                                                                                                                                                               | Current boundary                                                                                                                                                              |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| India Post PIN directory                         | Ecommerce address form: `GET /reference/pins/:pinCode`; offer district/state suggestions.                                                                                                  | A PIN match is a suggestion, not address proof.                                                                                                                               |
| OpenRouteService                                 | Ecommerce and fleet address suggestions: `GET /reference/geocode?q=...`; shipment road distance: `GET /consignments/:id/road-route`; optional quote: `POST /freight-estimates/road-route`. | `truckSafe:false`; ask the operator to confirm real vehicle suitability. A route response never changes an agreed quote automatically.                                        |
| AGMARKNET                                        | Ecommerce reference panel: `GET /reference/market-prices` or `/reference/market-prices/mapped`.                                                                                            | Show source date, unit and freshness. A mapping may be `UNMAPPED`; reference values cannot replace listing or offer prices.                                                   |
| Listing images / Sharp                           | Ecommerce seller uses upload intent, signed `PUT`, then `complete`; readers use `GET /lots/:id/images`.                                                                                    | Signed URLs expire. Originals and WebP derivatives stay private; refresh read URLs when needed.                                                                               |
| Draft PDF / QR                                   | Ecommerce invoice views use `/orders/:id/invoice-drafts/:draftId/pdf`; shipment screens use `/consignments/:id/qr.svg`.                                                                    | PDF is an unverified draft; QR is an opaque reference, not delivery authorization.                                                                                            |
| Notifications / QStash                           | All clients read `GET /notifications`; browser clients can use `GET /notifications/stream`.                                                                                                | QStash is server-side. Events may arrive after the write; always refetch the linked resource.                                                                                 |
| Expo push                                        | Driver app registers/revokes `/driver/push-devices/:deviceId` after client and backend activation.                                                                                         | Recheck deployment flags/FCM credentials; token registration code is implemented, device delivery needs separate evidence.                                                    |
| Supabase Realtime                                | Vendor trade chat subscribes to a private `offer:UUID` channel using `/realtime/token?topic=...`; trip clients remain to wire.                                                             | Realtime credentials are required outside tests. A `changed` event refetches the API; unavailable Realtime falls back to polling. Verify authorized and denied subscriptions. |
| Turnstile                                        | Add browser widget or the driver WebView challenge before enabling email-code enforcement.                                                                                                 | Recheck enforcement settings and client challenge support; never send an empty/reused token when enabled.                                                                     |
| Drizzle, PostGIS, search, Redis, Sentry, PostHog | No direct frontend credential or database connection. Use the API's search, corridor, and diagnostic behavior.                                                                             | These are backend implementation and observability services. Never put their server keys in a client build.                                                                   |

- Phone OTP is a development compatibility path only. Each client needs its own
  email sign-in test against the current VT API and client revision.
- Demo payments/subscriptions and simulated e-way records retain simulation labels. Driver/Vehicle Admin review is a separate nonofficial human decision. Direct-bank records are separate transfer attestations;
  VT does not settle money or issue official statutory documents.
- ORS geocoding and driving-car distance/ETA and AGMARKNET reference prices
  have live provider checks. Road estimates are not truck-certified; market
  prices never reprice a listing. Driver-uploaded trip GPS is connected; third-party telematics is separate.
- Turnstile and Expo push require current credential/flag and client checks;
  old disabled-state reports are not current configuration evidence. In-app
  notifications, polling and the scheduled worker already function.
- `/openapi.json` and `/reference` serve the generated API contract. Use the
  endpoint reference for actor permissions and state rules.
- Tests and smoke can create persistent synthetic records. Use the guarded VT
  target only for labelled, controlled journeys; use a disposable database for
  destructive replay and recovery drills.

## 8. Frontend handoff checks

| Client          | Minimum check before handing to QA                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ecommerce       | Email OTP survives a reload; `/me` selects the correct vendor business; a multi-item offer renders every line; a buyer can create an order, accept freight, record demo advance, and see transport IDs and both payment records after refresh. Seller sees only its own consignment invoice amounts.                                                                                                                             |
| Fleet dashboard | Email OTP survives a reload; a matching `PENDING` open-pool request appears; accept/plan succeeds before cargo readiness; provisional cargo, route, synthetic compliance documents, assignment, variance review, and replacement approval states render from refreshed API responses.                                                                                                                                            |
| Driver app      | Activation and later email login work on a physical device; private KYC submission stays Pending Admin Verification until independent document/entity approval; no self-approval controls exist; duty and standing truck load before assignment; pickup guard rejects early code entry; offline replay preserves event IDs and idempotency keys; pooled consignment handoffs and buyer confirmation are reflected after refresh. |

All three should display the `/verification-mode` notice in simulated mode,
handle `401`, `403`, `409` and `429` without assuming an action succeeded, and
show demo payments and documents as simulations. Confirm browser origins on
the deployed web hosts and cookie persistence in each actual browser; native
apps do not use CORS. A successful backend smoke does not replace these client
checks. Historical verification evidence is preserved in the
[2026-11-11 backend audit](../archive/audits/live-backend-verification-2026-11-11.md).

For backend verification details, see [API testing](../testing/api.md).

Deployment references: [Vercel Express deployment](https://vercel.com/docs/frameworks/backend/express),
[Vercel monorepos](https://vercel.com/docs/monorepos),
[Vercel cron limits](https://vercel.com/docs/cron-jobs/usage-and-pricing),
[Better Auth cookies](https://better-auth.com/docs/concepts/cookies), and
[Supabase connection modes](https://supabase.com/docs/guides/database/connecting-to-postgres).

Driver delivery measurement corrections use the same load-event POST with
`kind: "UNLOAD"`, complete `items`, the saved `evidenceId`, and
`correction: { eventId, expectedRevision, reason }`. The reason is 5–1000 trimmed
characters. Read `correction_revision` from the current event (initially zero).
The server rechecks the active assignment/current stop, retains the previous
record and recalculates review status atomically. A correction does not resolve
an outstanding real shortage or alter commercial order lines. Stale revisions
return `MEASUREMENT_CHANGED`; retry lost responses with the same idempotency key.
The correction action closes when this delivery is prepared for receiver handover.

Receipt-code issuance and verification now recheck complete saved item quantities,
resolved measurement reviews, the READY unloading cargo photo and READY signed
proof. Missing prerequisites return `DELIVERY_EVIDENCE_NOT_READY`; verification
does not consume the code in that case. The code confirms receipt after delivery
evidence, rather than authorizing unloading. Pool execution includes
`receiptReady` and `receiptVerifiedAt`; exclude verified receipts from OTP forms.
Buyer order consignments include `delivery_receipt_ready` and
`delivery_receipt_verified_at`. Read completed status after Driver verification, without another Buyer email/PIN action. Historical verified-pending rows need reviewed reconciliation. Buyers refresh receipt status; completed cargo cannot issue another receipt PIN.

## Fleet canonical corridor rollout

Read [operating bases and road-data workflow](../architecture/fleet-operating-corridors.md) for saved-base version selection, owner-only writes, optimistic PATCH/DELETE, request/trip road provenance and exact partial-dispatch recovery. New connected routing never posts client distance/tolls/rate cards/provisional cargo. Apply migration 167 with the matching API release; see [the deployment gate](../deployment/README.md).

## Notification inbox counts and pages

`GET /notifications` returns the existing `data` array plus `unreadCount` for
all matching unread rows and `pageInfo.nextCursor` (opaque string or null).
Use `?cursor=...` for older pages and optional `limit` from 1 to 100 (default
100); sort is newest first with a stable ID tie-break. Never derive the inbox
badge or Mark All Read availability from the displayed page. An older unread
alert can exist when every displayed row is read. Missing count metadata is
unknown, not zero.

Fleet must include the selected `businessId` for reads, read-one and read-all.
The API requires current membership/capability and keeps per-business read
state. Clearing A leaves B and the account-wide inbox untouched. Vendor and
Driver keep account-wide read state. Client cache and pagination state must
include account and selected business so delayed replies cannot populate another
scope. API/client revisions should be deployed together; older clients do not
use the new count metadata. No database migration is required.
