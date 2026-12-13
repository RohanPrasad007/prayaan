# Seller-confirmed packing readiness

Independent QA: [Rohan's Review card](https://trello.com/c/0qb2IojX).

Implementation card: https://trello.com/c/DSmHqzQB. This is the normal Vendor readiness path for consignments with a saved packing snapshot. An explicit measured path remains for legacy cargo. Deployment and Rohan�s independent acceptance are separate from local implementation.

## Seller flow

The fulfilment page loads the exact consignment packing version and shows each booked product quantity/unit, pinned profile version, outer-package count, conservative gross weight and volume. A partial package consumes a whole outer package�s dimensions and gross-weight allowance. Commercial sale quantity and price are unchanged. Seller confirms cargo is physically packed as shown and staged at the booked gate. Body, refrigeration and hazardous-cargo declarations must be explicit where unknown; existing known requirements cannot be weakened. No manual transcription of totals is required.

For PENDING cargo, �Packing changed for this shipment� edits package dimensions, full-pack weight, units per pack, type and stackability. A server preview shows new versus saved totals and floor area before saving. This appends a shipment-only immutable version; it does not revise the original profile, listing or other bookings. Creating a reusable profile is a separate named action and does not automatically link it to a listing. Assigned cargo must be unassigned/replanned before changing its packing. An accepted price is never silently revised.

## Runtime contract and boundaries

`POST /api/v1/consignments/:id/ready` accepts `{mode:"PROFILE",expectedConsignmentVersion,expectedPackingVersion,sellerConfirmed:true,requiredBodyType:string|null,requiresRefrigeration:boolean,isHazmat:boolean}` with an `Idempotency-Key` (8�120 characters). The strict profile schema rejects submitted weight/volume/package totals and origin overrides. The API checks Seller authorization before replay and again inside the transaction. Stale versions, incomplete item coverage, wrong sale units, missing/foreign/archived profiles and mismatched immutable snapshots block confirmation. It resolves the pinned version, never the latest replacement. Booking quantities use exact four-place arithmetic.

The API derives whole outer-package count, conservative weight, external volume and maximum package dimension. Sources are `SELLER_PROFILE_CONFIRMED` and `SELLER_SHIPMENT_PACKING_CONFIRMED`, with `packing_confirmed_at/by`. `package_equivalent` stays null: physical packages have no approved conversion to legacy capacity units. The old measured payload/source `SELLER_CONFIRMED` remains supported with its existing capacity checks. No historic measurement is rewritten. Raw booked location/contact provenance is preserved.

Assigned readiness serializes on the affected trip, selected vehicle, consignment, route legs and peer cargo, rechecking payload, volume, body type, refrigeration, hazardous handling and longest package on the vehicle and every overlapping leg. Missing peer capacity or physical-fit review blocks release. Errors identify the exceeded value/available capacity and correction or Fleet replan action. Physical package count does not establish floor layout, stacking, orientation or door clearance: Fleet�s recorded fit review remains mandatory. Accepted platform freight whose cargo fingerprint differs returns `FREIGHT_REVIEW_REQUIRED`; Buyer must explicitly review/recalculate assumptions and Fleet replan. The endpoint leaves accepted amounts unchanged.

`app.lock_readiness_capacity_context(uuid)` is a narrow security-definer helper with a fixed search path, active Seller membership check and only runtime-role execution. It returns assigned vehicle constraints and per-leg aggregate capacity/review state; it does not disclose another Seller�s cargo identity or grant Seller writes to Fleet rows. Transactions contain no provider calls.

## Driver and Fleet provenance

Fleet shows profile allowances distinctly and retains manual physical-fit review. Driver sees allowance labels without prefilled actual observations. LOAD measurements against a profile allowance use baseline kind `PROFILE_ALLOWANCE` and classification `NO_BASELINE`: an allowance difference is not a measured shortage or a payment-adjustment basis. A positive first LOAD measurement with explicit matching item counts and package count may be RECORDED when it stays within the reserved weight allowance and the current assigned vehicle/reviewed route capacity is revalidated. It remains NO_BASELINE against the planning allowance; firstMeasurementAccepted identifies acceptance, not an EXACT tolerance match. This measured LOAD establishes the later delivery reference. Above-allowance/zero weight or count discrepancies still require Fleet review; missing evidence, unauthorized access or failed route/capacity checks remain blocked. No existing review record is automatically released and no tolerance or backfill is invented. UNLOAD still compares against actual loaded kilograms and preserves the existing variance/unload workflow.

## Database and release

Migrations `20261212018300` through `20261212018500` are applied to **vt-staging / tester / akshaytester5280@gmail.com**, project `aqziacloliklfqxvtzjj`. Migration183 adds provenance/confirmation fields, assessment baseline and initialization metadata (`finalPackedMeasurementRequired:false`). Migration184 adds the capacity helper; migration185 fixes its PL/pgSQL vehicle-lock alias in a forward migration. Applied files are immutable. No environment variable, dependency, paid provider or public RLS grant was added. The pre-existing reviewed migration167 source exception remains unchanged.

See [verification and independent QA](../testing/profile-confirmed-readiness-2026-12-12.md). Hosted/device acceptance remains separate; the reported real shipment and truck are not test fixtures.

## Explicit recovery of an older saved pickup review

Migration `20261212018800_recheck_profile_pickup.sql` adds the restricted-runtime
function behind `POST /driver/trips/:tripId/load-events/:eventId/recheck`. The
assigned, approved Driver explicitly requests reassessment before departure.
This is not an automatic GET/refresh migration or permission to edit measurements.
Only a saved LOAD with PROFILE_ALLOWANCE/NO_BASELINE, matching current staged
profile cargo, explicit matching order-item/package quantities, positive weight
within allowance, no discrepancy note, original loading evidence and consumed
Seller handover is eligible. Current freight/bank readiness and all reviewed
route-leg capacity are checked again. Started trips (including a prior start
event), changed assignments and genuine discrepancy reviews stay closed.

A narrow security-definer function with a fixed search path and no public execute
permission performs the checks under order/trip/event/cargo/vehicle locks. It
changes only REVIEW_REQUIRED to RECORDED, increments trip version and appends
PICKUP_PROFILE_RECHECKED plus one LOAD_RECORDED outbox event. Repeating an already
accepted request adds no duplicate audit/notification. Driver raw UPDATE rights
are not expanded; saved observations/photos/assessments remain unchanged.

Driver shows RECHECK SAVED PICKUP for an eligible-looking saved profile review,
then refreshes authoritative readback. Errors leave the review intact. The button
is an online explicit action, never queued or automatically retried. Roll out the
migration with matching API and Driver code before using it. No reported saved
pickup was directly modified as part of implementation.
