# Buyer delivery selection and frozen receipt scope

Implementation: [Trello card339](https://trello.com/c/n8EjF45g).
Independent [Rohan QA](https://trello.com/c/fFjdMS2u) remains in Review.

## Selection and visibility

Order detail presents every pending delivery with its full cargo identity, seller,
booked destination, exact trip/assignment state and Driver evidence readiness.
A single pending delivery is selected visibly; several pending deliveries require
an explicit radio choice. A blocked delivery does not hide a ready sibling. Native
radios support keyboard navigation and the list wraps on narrow screens.

`BuyerDeliveryReceipts` requires the actual buyer business. The page additionally
requires Buyer capability. No new API permission or ownership rule is introduced.
The selector delegates to the same `ConsignmentFulfilment` BuyerReceipt used on
the per-consignment fulfilment page. Seller-managed proof remains a separate
workflow with independent buyer email consent.

## Private operation lifecycle

The scope comprises actor, business, order, cargo, cargo version/status, exact
current trip resolution and seller-managed dispatch identity/status. The shared
[exact-trip policy](consignment-trip-resolution.md) supplies the association;
array positions and historical trips never supply an action target.

Reordering or refreshing the same revision preserves selection and typed email
code. A changed version/trip/assignment/status, completion or cancellation retires
the form, explains why and requires explicit reselection. It does not jump to the
remaining delivery. Actor/business/order changes unmount the private scope. User
selection of another idle delivery starts clean. Pending or uncertain writes lock
the selector until their result is reconciled; read errors still permit explicit
refresh. Backend validation remains authoritative.

The shared write controller prevents double submission, retains retry identity,
ignores unmounted responses and refuses follow-up writes from an old scope. Email
challenges must match the selected resource/action and expire within five minutes.
Expiry clears the form and typed code. Carrier verification is checked again after
asynchronous email verification and before the separate final confirmation;
revoked prerequisites or expired challenges cannot continue that chain. Independent
handoff-code and buyer-email gates are preserved.

## Delivery boundaries

No migration, environment or dependency change. Existing canonical database policy
is unchanged. No actual shipment records were repaired. Controlled browser/API
responses establish client request targeting, not actual Driver handoff, SMTP
delivery or hosted acceptance. See [verification](../testing/buyer-delivery-selection-2026-12-12.md).
