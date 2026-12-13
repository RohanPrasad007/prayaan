# Shipment contacts

The pickup contact belongs to the selling business and the delivery contact belongs to the buying business. A phone is never inferred from a user profile or a listing. Contacts are private operational data, not public catalogue fields.

The [Vendor implementation](../architecture/vendor-shipment-contacts.md) may prefill actual account values as an editable suggestion, but requires explicit save/booking confirmation. It never changes login identity. Saved geographic gates are separate from business defaults; the exact selected receiver is sent top-level as `deliveryContact`, then contacts are frozen on each consignment's origin/destination. A geographic pin does not verify a phone or designate a person.

## Set business defaults

An owner of a business with `SELLER` capability can call `PUT /api/v1/businesses/{businessId}/operation-contacts/PICKUP`. An owner with `BUYER` capability can set `DELIVERY`. `GET` uses the same capability and accepts any active member. The request body is:

```json
{ "contactName": "Warehouse dispatch", "contactPhone": "98765 43210" }
```

`contactPhone` can be omitted or `null` when no callable number is available. India mobile forms are normalized to `+91...`; valid international E.164 numbers are accepted. Invalid phone text returns `VALIDATION_ERROR`. The response uses database field names: `contact_name`, `phone_e164`, `phone_verification`, `updated_at`. An unset default returns `contact:null`.

`ACCOUNT_MATCH` means only that the number equals the authenticated actor's account phone at the time of saving. It is not proof of the named contact's identity or reachability. Any other supplied number is `UNVERIFIED`; a missing number is `MISSING`.

Current default editors send optional `expectedUpdatedAt` with the exact returned UTC ISO timestamp (six fractional digits), or null when no default existed. The server checks it atomically; a changed/new competing default returns `409 CONTACT_DEFAULT_CHANGED`. Omission preserves old-client compatibility. Do not parse/reformat away the timestamp's PostgreSQL precision before sending it back. Current Vendor pins its initial draft and requires explicit reload after a background change.

## Booking snapshot

Direct `POST /api/v1/orders`, awarded RFQ conversion, and accepted offer conversion accept optional top-level `deliveryContact` with the same shape. An explicit buyer delivery contact takes priority over the buyer business default. Each seller's pickup default supplies that seller's consignment. If a default is unset, the contact is explicitly `MISSING` and no phone is invented. A contact embedded in a lot's location or the buyer's destination is discarded.

The `origin` and `destination` objects on an authorized consignment contain `contactName`, `contactPhone`, `contactRole`, `contactSource`, `contactAvailability`, `contactPhoneVerification`, and `contactCapturedAt`. Sources are `BUSINESS_DEFAULT`, `BOOKING_OVERRIDE`, `BOOKING_UPDATE`, or `MISSING`. A phone absent from the snapshot has `contactAvailability:MISSING_PHONE`.

Business-default changes affect future bookings only. Mixed-seller direct orders have one consignment per seller; clients must use each consignment's own `origin` contact. `GET /orders/{orderId}` exposes these to buyer and relevant seller; `GET /trips/{tripId}` exposes full consignment details to the owning Fleet business and assigned driver. Each full trip stop includes `contactCandidates:[{consignmentId,contact}]`, derived from cargo joining or leaving adjacent route legs. A pooled stop may have several candidates; the Driver client must select the correct consignment. Buyer and seller trip participants receive only a limited trip view.

## Correct an active shipment

The seller business owner can update `PICKUP`; the buyer business owner can update `DELIVERY`:

```http
PUT /api/v1/consignments/{consignmentId}/contacts/PICKUP
Content-Type: application/json

{"contactName":"Evening warehouse lead","contactPhone":"+919876543210"}
```

The response is `{data:{consignmentId,kind,contact,changed}}`. A changed contact updates the consignment snapshot and appends `app.consignment_contact_changes` with the prior and current contact. Repeating the identical booking update returns `changed:false`. Delivered or cancelled consignments return `CONTACT_HISTORY_LOCKED`. The trip detail endpoint should be refreshed before a driver calls a contact; a business default is not the live shipment contact.

Current booked-contact editors also send optional positive `expectedVersion`. It is checked after authorization under the consignment lock; stale drafts return `409 CONTACT_BOOKING_CHANGED` rather than overwriting a refreshed shipment. An uncertain write/readback must be reconciled before another edit. These metadata corrections do not move a booked gate or change the before-handover-only destination policy.

## Older shipments and limits

Shipments created before migration `20261207011800_shipment_contacts.sql` have no stored contact metadata. Authorized order and full trip reads project legacy `contactName` or `contactPerson` and a valid normalized `contactPhone` as `LEGACY_LOCATION`/`UNVERIFIED`, with `contactCapturedAt:null`. An invalid or absent legacy phone remains missing. If the location has no contact, the read reports `MISSING`. This projection does not rewrite stored history. An authorized owner can set a current contact with the consignment update route while it is active. Historical delivered/cancelled shipments remain unchanged.

The API does not send SMS, confirm a phone is reachable, map a pooled route stop to a single contact, or grant a driver access before assignment. A replaced or cancelled driver assignment cannot read the full trip contact projection; a completed assignment retains historical access. Driver UI must identify the consignment for each stop before offering a call action. The contact value is personal data: do not log it or copy it into public listing payloads.
