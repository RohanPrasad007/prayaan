# Authoritative order assignment visibility

Implemented for [the Vendor assignment card](https://trello.com/c/1wwJhdzm). Assignment is a read-only operational record; it never proves pickup, loading, delivery or payment.

## Selection and isolation

The exact-consignment trip policy runs first. A unique current trip supplies `assignment`, `assignmentResolution` and separate `assignmentHistory`. The shared `resolveTripAssignment` policy uses valid assignment/trip/Driver/vehicle UUIDs and known statuses, never presence of a name, row ordering or a guessed first journey. Duplicate identical records deduplicate; conflicting duplicates are unavailable. Multiple live versions are ambiguous, never newest-wins.

| State        | Meaning                                                                                                        |
| ------------ | -------------------------------------------------------------------------------------------------------------- |
| PENDING_ACK  | One current assignment, awaiting Driver acknowledgement                                                        |
| ACKNOWLEDGED | One acknowledged current assignment                                                                            |
| UNASSIGNED   | Read succeeded and the current planned/live trip has no assignments                                            |
| CANCELLED    | Trip/cargo cancelled or only cancelled/rejected/replaced assignment history remains                            |
| COMPLETED    | Unique completed assignment on an eligible completed trip; cargo must be delivered for that trip to be current |
| AMBIGUOUS    | Multiple current assignments or trip associations; refresh/support required                                    |
| UNAVAILABLE  | Incomplete, inconsistent, malformed or unavailable projection; no inferred assignment                          |

Completed assignments never become current on a live trip. Cancelled/replaced/rejected rows stay history. No current trip with cancelled-only trip history shows a retired state; no usable evidence stays unavailable. An assigned ID with missing plate or name displays **Assignment recorded; details unavailable**. UI labels may show a known plate/name independently without inventing missing values.

Vendor maps only the exact order/cargo/current-trip assignment and ignores stale `assigned_truck`, `assigned_driver_name` and `assigned_driver_phone` flat fields. It validates the current pointer against assignment history. Seller-managed dispatch retains separate party-declared vehicle, Driver and contact fields; this is not a Fleet assignment or verified Driver identity.

## Minimal database projection

Migration `20261212018700_order_assignment_display.sql` adds `app.order_assignment_display(uuid[])`. It returns exact consignment/assignment/trip/Driver/vehicle IDs, assignment status/time, vehicle registration and Driver display name. It exposes no phone, email, identity document, financial or private roster fields.

The stable SQL security-definer function uses a fixed `pg_catalog,pg_temp` search path and schema-qualified references. Access requires the actor to be the exact cargo's buyer/seller, trip Fleet owner or assigned Driver. An unrelated actor, missing actor or another seller's cargo returns no rows. Only the current `prayaan_api` runtime role has execute permission; PUBLIC, anon, authenticated and service_role are revoked. Existing Driver/vehicle roster RLS stays intact. No Vendor Fleet-list request or owner-pool request bypass is introduced. Left joins preserve assignment identity when authorized display details cannot resolve to the trip's Fleet.

Apply the migration before releasing the API and paired Vendor. Missing-function errors return a generic schema-rollout 503 without leaking database messages. No environment or dependency changes are required. Existing assignments, shipments, operational gates and phone visibility policy are unchanged.

## Refresh and acceptance

The assignment panel uses the existing actor/business/order Query key, scoped page lifetime and authorized order detail read. Refresh is read-only and disabled while fetching; account/business changes retire the prior page context. It cannot dispatch or acknowledge an assignment. Receipt targeting and financial permissions remain separate.

See [verification and independent QA](../testing/order-assignment-visibility-2026-12-12.md). Hosted activation remains deferred to 13 December 2026; local and controlled connected fixtures do not establish real-account or physical cargo acceptance.
