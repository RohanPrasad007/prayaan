# Booked gates and legacy route remediation

The Vendor correction screen now uses the [shared operational gate picker](vendor-operational-gates.md) for both saved selections and newly confirmed pins. It submits the existing proposal contract; this presentation change does not apply addresses directly or bypass freight/participant reapproval.

The [approved policy](../decisions/0016-pre-handover-booked-gate-corrections.md)
permits corrections before handover only. Implementation:
`20261210016500_destination_reapproval.sql` and
`20261210016600_corrected_trip_window.sql`, with API router
`apps/api/src/routes/destination-changes.ts`.

## Address writer and reader inventory

| Surface                                | Authority and behavior                                                                                                                                                                                                                                                                                                                                       |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Saved locations                        | Owner-only draft/edit/confirm; immutable versions. PICKUP_GATE, DELIVERY_GATE, OPERATING_BASE and OTHER stay distinct. USER_CONFIRMED is user pin confirmation, not official or truck-access verification.                                                                                                                                                   |
| Listing creation/origin edit           | Resolve current confirmed seller PICKUP_GATE inside the transaction. Raw legacy input stays UNCONFIRMED/UNKNOWN with server-set manual provenance, even if it submits provider-like source/precision. Listing edits leave booked consignments unchanged.                                                                                                     |
| Direct order, RFQ and offer conversion | Copy listing origins and resolve the buyer's selected DELIVERY_GATE. Reject wrong-business/kind, stale and unconfirmed selections. Reused conversions keep their original booking.                                                                                                                                                                           |
| Onboarding/profile/legal/billing       | Account/business metadata does not establish an operational gate. Create and confirm the gate explicitly; never infer it from a city or GST/legal address.                                                                                                                                                                                                   |
| Fleet corridors                        | [Versioned operating-base snapshots and directed radius](fleet-operating-corridors.md) configure coverage, separately from booked gates. Corridor/base edits never move consignments.                                                                                                                                                                        |
| Booked corrections                     | Buyer proposes delivery; seller proposes pickup. Current confirmed saved version plus explicit affected-business approvals. Ordinary saved-location edits stay disconnected from bookings.                                                                                                                                                                   |
| Routes/fulfilment/Driver               | Exact consignment IDs, booked stop identity and versioned snapshots. Applied corrections remove stale planned routes; active assignments must be cancelled first. Native GPS is separate from booked stops.                                                                                                                                                  |
| Contacts                               | Preserve all seven booked contact fields, including null phone/provenance. Defaults and contact-edit APIs remain separate. No contact is inferred from geocoding.                                                                                                                                                                                            |
| Freight/bank                           | Supersede current CARRIER_QUOTE/PLATFORM_TARIFF rows without overwriting historical prices. Corrected ASSIGNED cargo may be repriced before handover; positive routing_revision joins its price fingerprint. Replacement platform prices retain an attached Fleet beneficiary. Bank instructions/claims/credit records stay tied to their original estimate. |
| E-way/documents                        | Advance changed shipment applicability to UNDECIDED and invalidate current internal bill records. Earlier bills/events/PDFs stay history. Internal CANCELLED does not mean government cancellation. Review and regenerate current packets as needed.                                                                                                         |

## End-to-end use

1. Cancel the existing predeparture Driver assignment, if any. Live/loaded trips
   cannot enter this workflow.
2. From a Vendor order, open the gate-change link. Select pickup (seller) or
   delivery (buyer), choose a confirmed saved gate or confirm a new one, and
   submit a reason of 20–1,000 characters.
3. The pending proposal records the initiating business approval, old/new gate,
   consignment/trip versions and exact affected cargo/participant business IDs.
   No booked location moves yet.
4. Open **Gate reviews** in Vendor/Fleet for the selected business. Each owner
   reviews the exact gate, records a note and acknowledges invalidation before
   approving/rejecting. Only the initiating business may cancel. A person owning
   two businesses must explicitly act for both.
5. Final approval atomically rechecks/apply. Stale versions, changed membership,
   changed parties/gate or handover return 409 with no partial application.
   Rejection/cancellation leave the booking intact.
6. Recalculate and accept freight, review current e-way applicability/evidence,
   review the corrected trip window, rebuild/review the provider road route and
   assign again from the Fleet correction page. Old bank evidence is
   not reassigned to a new estimate and no transfer/refund is executed by VT.

Pages use actor/business-qualified Query keys, remount unsaved forms on context
changes, refresh after mutations and poll reviews every 30 seconds. Outbox inbox
notifications go to participant owners, with Fleet-business-qualified targets.
Local tests do not prove hosted worker or real-device delivery.

## Legacy correction procedure

Use the Fleet assignment's **Audit booked gates and predeparture route** link.
The read-only audit compares saved stops and memberships against exact booked
consignments and exposes unresolved pin provenance and prior archives. It never
infers replacement coordinates.

For a PLANNED trip without active assignments/reservations, consumed handover,
measurements or an on-route pool revision, reset with a reason and acknowledgement.
VT archives full stop/leg/provider-geometry/allocation rows with the previous trip
version, operator and reason, then clears current planning rows. It invalidates
quotes, unused codes, active holds and ETAs. Booked gates/measurements/payments
remain unchanged. Correct a wrong booked gate through approvals; otherwise replan
from the existing gate. Delivered history is never retrospectively confirmed.

## Persistence and authorization

`destination_change_requests` handles both `location_side` values. Its
`previous_location`/`proposed_location` fields hold the selected-side old/new
gate, including ORIGIN proposals. Decisions retain explicit business approvals
and rejections; a cancellation outbox record retains actor/business/note.
`predeparture_route_revisions` retains full old routes. Runtime has SELECT-only
grants and participant/Fleet RLS on these tables. Bounded SECURITY DEFINER entry
points use fixed search paths, revoked PUBLIC EXECUTE and active-owner checks.
Request handlers use only the restricted actor-scoped pool.

Lock affected orders in UUID order before trip/cargo rows; pickup/freight guards
share the order lock. Consumed codes and any load measurement block correction.
Revoked, never-consumed codes do not permanently block replacement freight.
See [endpoints](../api/endpoint-reference.md) and
[verification/QA](../testing/booked-gate-corrections-2026-12-10.md).
