# Driver arrival and pickup readiness

Physical arrival, seller handover, loading, and departure are separate events. The driver may record arrival after acknowledging an assignment, even if the buyer has not accepted freight or the seller has not marked cargo ready. Arrival does not change trip status, issue or verify a code, or transfer custody.

New arrival observations are accepted in `ACKNOWLEDGED` or `IN_PROGRESS`; the
latter supports on-route pickups introduced by the pooling workflow. A pooled
arrival must identify a consignment at the current pickup stop. New observations
outside those trip states are refused. An identical saved event can still replay
after the trip state or capture-time window changes, provided the current Driver
still has the required acknowledged assignment; changed payloads conflict and
never create an extra event. Arrival never advances custody or the trip state.

## Client sequence

1. After assignment acknowledgement, send `POST /api/v1/driver/trips/:tripId/arrival` with a stable `clientEventId`, `capturedAt` and optional GPS/consignment. Persist the same payload for an offline retry. A first write returns `201`; an identical replay returns `200` and the original event ID. The current driver may retrieve the event through `GET /api/v1/trips/:tripId`.
2. Fetch `GET /api/v1/driver/trips/:tripId/pickup-readiness` whenever the driver opens the pickup screen or returns from waiting. Show every `blockers` entry with its `responsibleRole` and `action`. This no-store read accepts `AWAITING_ACK`, `ACKNOWLEDGED` and `IN_PROGRESS` trips. It returns `409 INVALID_TRIP_STATE` outside those states. On-route cargo can therefore expose its handover blockers after the original departure.
3. The seller issues a code through `POST /api/v1/consignments/:consignmentId/pickup-code` after all active consignments in that order have current accepted carrier quotes and this consignment is ready. The driver enters the code in `POST /api/v1/driver/trips/:tripId/consignments/:consignmentId/verify-pickup-otp`. The readiness read never returns the code or its hash.
4. After the current driver verifies a code, `canLoad` becomes true only while the order has accepted freight, the cargo is ready, the assignment is acknowledged and the driver is on duty (or `on_trip` for an in-progress pickup). Upload and complete a loading photo, create `LOADING` evidence, then record measured quantities through `POST /api/v1/driver/trips/:tripId/load-events`. The load write rechecks freight and handover under the current assignment. Inspection and arrival alone never authorize loading.
5. Call `POST /api/v1/driver/trips/:tripId/start` only after every trip consignment is ready and its code was verified by the assigned driver. The server locks and rechecks current accepted freight for every consignment before departure. The current API does not yet require a recorded load event before departure; the Fleet variance-resolution endpoint currently requires a trip in progress. Clients should record the load before departing when possible and must surface any unresolved variance. A readiness snapshot is advisory and never bypasses a write error.

## Synthetic example

For a confirmed order with cargo ready but no accepted carrier quote, the driver may check in and receives a readiness item such as:

```json
{
  "tripId": "67c60d7f-6969-4e5f-87b0-e6e723ed5132",
  "tripStatus": "ACKNOWLEDGED",
  "canRecordArrival": true,
  "canDepart": false,
  "consignments": [
    {
      "consignmentId": "af063dd5-312c-4765-a853-b9c2768fbe55",
      "consignmentStatus": "ASSIGNED",
      "orderStatus": "CONFIRMED",
      "cargoReady": true,
      "freightAccepted": false,
      "quoteState": "AWAITING_FLEET",
      "challengeState": "NONE",
      "blockers": [
        {
          "code": "FLEET_QUOTE_REQUIRED",
          "responsibleRole": "FLEET",
          "action": "Submit a current carrier quote for every active order consignment"
        },
        {
          "code": "PICKUP_CODE_REQUIRED",
          "responsibleRole": "SELLER",
          "action": "Ask the seller to issue a new pickup code"
        }
      ],
      "canIssueCode": false,
      "canVerifyCode": false,
      "canLoad": false,
      "codeVerified": false
    }
  ]
}
```

A `PLACED` order reports `ORDER_NOT_CONFIRMED` before freight blockers. When all active order consignments have current quotes but one remains unaccepted, `quoteState` is `AWAITING_BUYER` and the blocker is `FREIGHT_NOT_ACCEPTED` assigned to the buyer. An expired, locked or revoked server challenge requires a new seller code.
A stale client snapshot saying no code exists must not disable submission of a
fresh six-digit code the seller just issued; verification rechecks the server. A pending assignment blocks arrival and verification, though the seller may already prepare a code. `canLoad` becomes true after the current driver verifies the seller code and all listed commercial and cargo prerequisites hold; evidence and measured quantities are separate writes.

## Contract and access

The currently assigned driver alone can call the readiness endpoint. The database function returns only eligibility facts across order and freight rows, since the runtime driver role cannot read those rows directly. Seller pickup code issuance still locks the order before checking accepted freight; acceptance and quote revision cannot race past that cutoff. The driver cannot read the six-digit code from this endpoint. See the [endpoint reference](endpoint-reference.md) and generated [OpenAPI contract](openapi.yaml).

## Initial cargo and later pooled pickup

Initial trip-start readiness and B's on-route pickup are different scopes. B
uses its own consignment readiness and code on the existing `IN_PROGRESS` trip;
already-loaded A need not become loadable again. Completing B's measured pickup
advances its stop rather than creating another start/assignment. Buyer receipt
verification occurs only after unloading quantities/photos, not at this seller
gate. See [pooled freight](../domain/pooled-freight.md).
