# Pooled freight

The [remaining-route architecture](../architecture/remaining-route-pooling.md) and [ADR0018](../decisions/0018-repeated-whole-consignment-pooling.md) extend the original PR420 pilot. [Verification](../testing/remaining-route-pooling-2026-12-12.md) records migration, merge and independent acceptance state.

## Scope and actors

Independent whole consignments share one truck and its existing Driver assignment. Fleet can plan valid saved packing before Seller readiness and add further compatible consignments, including after completed drops release capacity. Driver waits at an unready pickup; Fleet explicitly replans or releases unpicked work. Within-consignment splitting follows the separate [before-advance same-Buyer policy](../architecture/split-delivery.md), currently under verification. Simultaneous trips for the occupied truck remain prohibited.

Vendor owns goods, addresses, packing and buyer acceptance. VT calculates the
published pilot freight rule. Fleet chooses a feasible truck, reviews physical
fit/access and claims the insertion. Driver records each pickup and delivery.
Each buyer signs off only their own order. The internal admin app supplies
staff triage, not unrestricted business-state or measurement editing.

## Complete sequence

The steps below retain physical and commercial gates of the original pilot; repeated planning follows the remaining-route architecture. The coordinated [upfront checkout contract](../architecture/upfront-checkout-freight.md) moves initial packing/price derivation into booking and accepts the exact platform price with the simulated 20%-of-total advance for new orders. It preserves the later physical readiness/loading gates and requires explicit reapproval after cargo changes; historical orders retain the baseline schedule. Check migration/client release state in [status](../status.md).

1. Sellers publish physical goods or a custom product. Select category,
   subcategory and commodity from the same active reference row. Archived
   taxonomy/services are not available for new physical listings.
2. Seller and buyer select and confirm operational pickup/delivery gates.
   Booking snapshots retain the chosen location version and coordinates;
   changing a saved address later does not move an existing order.
3. Create/convert the goods order. Conversion/retry must recover an existing
   authorized order rather than create a duplicate. Record the selected
   payment workflow; a demo advance is bookkeeping, not funds settlement.
4. Seller declares the full packing plan, then confirms physical readiness.
   Weight, volume, package count, units and physical-fit constraints are
   separate. A planning upper bound is not a pickup scale measurement.
5. Buyer requests the VT freight calculation and accepts its published rule and
   calculated amount. For this pilot, a Fleet-supplied bid is not required.
   The accepted price remains fixed when the route or tariff later changes.
6. Fleet plans A with valid gates/windows, an eligible truck and Driver.
   Booking can precede physical readiness; pickup/loading still enforce their
   own freight, payment, readiness, assignment and document gates.
7. Driver acknowledges the assignment (opening an active pending assignment
   currently performs acknowledgement), completes seller A handover,
   inspection, actual item/weight/package measurements and confirmed photo
   evidence, then requests departure. QR identification is not seller consent.
8. While A is travelling, upload Driver GPS from the VT app. A map application's
   blue dot alone is not uploaded trip telemetry. B is a newly booked, packed,
   ready and buyer-priced load, not another assignment on the same truck.
9. Fleet selects a travelling truck in request vehicle selection/on-route
   pooling. VT automatically calculates insertion, remaining capacity and ETAs.
   The owner does not enter arbitrary extra-km/minute/waiting numbers.
10. Fleet reviews the saved preview and confirms physical fit/access. An atomic
    first-winner claim appends B to the same trip/assignment; the Driver is
    notified. A preview is not a reservation. A stale preview requires recalculation.
11. Driver follows B's seller code, inspection, quantities and photos before
    completing B's pickup. Follow the current drop order supplied by the API.
12. At each buyer, record actual unloaded item counts, cargo weight, packages,
    cargo-at-dock photo and signed delivery proof. Wait for confirmed storage
    and resolve any UNLOAD/transit measurement review before receipt verification.
    Actual loaded counts, weight and packages are the delivery baseline; the
    original pickup-shortage report can remain under review without falsely
    becoming a second transit shortage. It is not auto-resolved by receipt.
13. That buyer requests their receipt code only after evidence is ready. Driver
    verifies it for the selected consignment. It confirms receipt; it does not
    authorize unloading or unlock the measurement form.
14. Successful Driver verification is the Buyer's final receipt, completing only that consignment. No extra carrier email/checkbox/button. Other Buyers remain independent; shared resources close after all required deliveries. Completed views restore summaries, not new PINs/uploads. Historical verified-pending rows require reviewed reconciliation.

## Published pilot price and ETA

`apps/api/src/platform-tariff.ts` is the calculation authority. For every fitting
reference tier, compute cargo share as the larger of weight share and volume
share, rounded upward to basis points. Price is the larger of the tier minimum
and that share × the cargo's own road distance × the full-capacity rate. Choose
the lowest resulting fitting-tier price and round the charge to paise. This is
space/weight occupation over distance, not a flat charge per bag or an owner bid.

| Tier   | Reference payload | Reference volume | Full-capacity rate | Minimum |
| ------ | ----------------: | ---------------: | -----------------: | ------: |
| SMALL  |          1,000 kg |             6 m³ |             ₹20/km |    ₹150 |
| MEDIUM |          5,000 kg |            20 m³ |             ₹40/km |    ₹250 |
| LARGE  |         10,000 kg |            40 m³ |             ₹60/km |    ₹400 |

These are configurable hackathon defaults, not surveyed market prices. The
optional API-only `VT_PLATFORM_TARIFF_JSON` overrides the complete validated
rule; `GET /api/v1/freight-tariff` publishes the effective rule. Snapshots record
rule/version, cargo and road provenance. Unaccepted estimates expire after
24 hours; acceptance fixes the amount. This expiry does not reserve a truck.

ETA uses provider driving time, a 20% travel buffer and 30 minutes per pickup/drop
by default. Initial estimates use two stops. Pooling recomputes each receiver's
estimate and checks booked delivery deadlines/trip end; it does not promise live
traffic accuracy, road access, bridge clearance or truck-certified navigation.

## Matching and claim rules

- A current `IN_PROGRESS` trip, acknowledged Driver/vehicle, saved
  packing and valid accepted freight are required. Seller readiness gates pickup.
- GPS must be uploaded for that trip, at most 10 minutes old and at most 200 m
  accuracy radius; the server also bounds future device-clock skew.
- Provider road legs and geometry are required. A city label, straight-line
  fallback or unavailable provider must not become an eligible route.
- The server inserts pickup-before-drop into the remaining route while preserving completed history and existing future order, within recorded time commitments. Payload and
  volume must both pass on every overlapping leg. Physical fit remains an
  explicit Fleet judgement, not automatic 3D packing.
- Claim rechecks request/cargo/price/GPS/vehicle/route versions under lock. Two
  owners cannot both win. Saved previews reserve nothing; there is no owner
  reservation countdown. Fleet can pause a truck's opportunities or hide an
  open load without cancelling it for other owners.
- Price allocation across the revised legs preserves each accepted amount.
  Updated ETAs do not silently reprice accepted orders.

## Codes with distinct purposes

| Code                                | Issuer               | Meaning                                   | Timing                                                 |
| ----------------------------------- | -------------------- | ----------------------------------------- | ------------------------------------------------------ |
| Seller pickup code                  | Authorized seller    | Cargo handover permission                 | Before loading quantities/evidence                     |
| Buyer receipt code                  | This order's buyer   | Receiver confirms recorded goods received | After saved unload quantities and both uploaded photos |
| Seller-managed receipt email action | API to Buyer's inbox | Explicit self-dispatch receipt consent    | Never an extra carrier PIN step                        |

Receipt issuance and consumption both recheck complete item records, resolved
measurement status and `READY` cargo/signed-proof media. A local preview is not
uploaded evidence. Failure returns `DELIVERY_EVIDENCE_NOT_READY` without consuming
the receipt code. Already-verified receipts cannot be reissued. Driver pool state
exposes `receiptReady`/`receiptVerifiedAt`; buyer order state exposes matching
`delivery_receipt_*` fields. Buyer uses **Refresh receipt status** to read Driver-completed receipt, without another confirmation or PIN. Historical verified-pending rows require reviewed reconciliation.

## Measurements, corrections and offline limits

Actual counts are entered in each item's displayed unit; scale weight and
packages are separate measurements. Reference values do not prefill new actuals.
Exact scale weight does not approve a short item count. Confirm all values before
upload/write, and keep genuine shortages visible.

Saved measurements lock. On the current drop, before submitting delivery proof
for receiver handover, Driver may choose **Correct saved delivery measurements**,
provide a reason and confirm old/new values. This online, revision-checked action
reuses the confirmed evidence, retains the previous event/items/assessment and
recalculates review status. It does not edit pickup, commercial order lines or
completed handovers. Fleet operational variance resolution is a different action;
its backend endpoint exists, while the Fleet assignment UI still lacks complete
review controls. Do not describe that UI gap as solved by Driver corrections.

Supported ordinary quantities/trip commands can use the Driver-scoped SQLite
outbox after prerequisite uploads. Receipt/pickup OTPs, photo uploads, Help
submission and measurement corrections require connectivity. Queued is not
confirmed; critical steps wait for the server. Session restoration must complete
before an absent Driver profile is interpreted as pending KYC.

## Remaining boundaries

A guaranteed readiness time, within-consignment split quantities across trucks, truck-certified routing, general capacity-backed invitation/hold conversion,
fully independent simultaneous app sessions and complete hosted/native/physical
acceptance remain separate work. Do not infer these features from a schema,
legacy endpoint or a passing synthetic fixture.

Use the [full manual procedure](../testing/pooling-account-to-delivery.md),
[automated pilot test](../testing/two-order-pooling-mvp.md),
[API reference](../api/endpoint-reference.md), [packing model](../architecture/packing-capacity.md)
and [dated evidence](../testing/pooling-e2e-results-2026-12-09.md).
