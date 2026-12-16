# Book transport before seller cargo readiness

This workflow separates carrier booking from the loading-bay handoff. An order can be confirmed, offered in the open fleet pool, accepted, and planned into a trip while its consignment is `PENDING`. The `is_cargo_ready` flag records the seller's later physical confirmation. A carrier-assigned consignment remains `ASSIGNED` when the seller marks it ready.

## Booking locations and dates

The seller records a pickup location on each listing with `originLocation` at `POST /api/v1/lots`, or later with `PUT /api/v1/lots/:lotId/origin-location`. A city is required. Existing published listings with no pickup location must be updated before they can be ordered. Migration 085 backfills pickup locations from the latest seller-confirmed historical consignment where one exists. The buyer provides a delivery destination with a city when creating an order or converting an accepted offer or awarded RFQ. An order spanning several listings from one seller requires those listings to share a pickup location because the current model creates one consignment per seller.

An awarded RFQ may supply its Seller-confirmed saved pickup gate instead of listing origin. Freight preflight and booked cargo use that same accepted-bid snapshot, with current-version checks before provider work and again under conversion locks. Bids without an override keep listing-origin behavior.

Each new consignment snapshots `origin`, `destination`, and `target_pickup_at`; `scheduled_delivery_at` stays null until an explicit delivery plan exists. Cities are normalized to lower case. The provisional pickup target is at least 24 hours after order creation, or after the longest on-demand listing lead time. Coordinates alone do not establish a road route or a delivery time. The Fleet trip window is the operational schedule, not a carrier promise or a truck-certified route.

## Fleet and seller sequence

1. The buyer confirms the order advance. The backend creates an open or targeted transport request, and matching corridor fleets receive the open-pool event immediately if the consignment is `PENDING` or `READY`.
2. A fleet can accept the request and call `POST /api/v1/trips` before seller readiness. The request becomes `ASSIGNED`, the trip starts as `PLANNED`, and the consignment becomes `ASSIGNED` while `is_cargo_ready` remains false.
3. `POST /api/v1/trips/:tripId/route/demo` can receive `provisionalCargo` measurements for not-yet-ready consignments. Capacity is checked against the selected truck. This is an estimate and `cargo_measurement_source` is `PROVISIONAL`. The fleet can then assign a driver.
4. An active member of the seller business calls `POST /api/v1/consignments/:id/ready` at the loading bay with final cargo measurements. The order buyer cannot do this, including in simulated verification mode. The pickup city must match the booked corridor. Final measurements must fit the planned vehicle and each affected route leg. The backend sets `is_cargo_ready=true` and `cargo_measurement_source=SELLER_CONFIRMED`, then emits `CONSIGNMENT_READY_FOR_PICKUP` to the active assigned driver's inbox and optional Expo push queue.
5. The seller issues a five-minute, six-digit code with `POST /api/v1/consignments/:id/pickup-code` and shares it with the on-site driver. The order buyer cannot issue it. The driver calls `POST /api/v1/driver/trips/:tripId/consignments/:consignmentId/verify-pickup-otp`. A not-ready consignment returns `409 CARGO_NOT_READY`; an incorrect or expired code returns `403 INVALID_PICKUP_CODE`. Codes allow five failed attempts and a one-minute reissue interval. Codes are hashed in the database. No email or SMS is sent for this handoff.
6. At the origin dock, the acknowledged driver can create a media upload intent, attach `LOADING` evidence, and record a `LOAD` event with actual weight, package count, and item quantities before departure. `UNLOADING` evidence and `UNLOAD` events remain unavailable until the trip is `IN_PROGRESS`. Initial departure verifies the cargo currently being started; a future
   on-route B pickup is not a prerequisite for A's start. B later verifies its own
   seller code and load on the same IN_PROGRESS assignment, then completes its stop. Start rejects missing seller readiness or pickup verification. Loading evidence and item-level quantity records remain separate.

Reassignment before departure invalidates the old driver's ability to start. A seller can issue a new code for a replacement driver after the first code was consumed by the previous driver.

## Release boundary

Migrations 084–087 are additive and were applied to the configured development database on 2026-11-10. Migration 087 preserves pickup-code audit records when a predeparture consignment is cancelled. Deploy the same migrations before deploying these API routes. The three clients need to capture listing pickup and order destination cities, show cargo readiness separately from trip status, and add seller-code and driver-verification screens. Existing clients that omit destination city or use a listing without pickup location will receive `DESTINATION_REQUIRED` or `PICKUP_LOCATION_REQUIRED` until updated.

Migration 088 historically added `DEMO_BUYER_CONFIRMED` to preserve old audit records. Migration 093 restores the seller-only pickup-code insert policy. Current API code never issues that source or authorizes a buyer to confirm seller cargo. Existing records retain their historical provenance.
