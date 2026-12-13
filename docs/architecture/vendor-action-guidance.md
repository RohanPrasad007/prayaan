# Vendor checkout and fulfilment action guidance

Seller packing/readiness/Driver pickup PIN now share [one inline panel](vendor-inline-pickup.md) on Order Details. Prerequisite roles and server timing remain visible; reload or readiness confirmation never automatically issues a PIN. Legacy fulfilment retains delivery/document functions and a main-panel anchor.

[Profile-confirmed cargo readiness](profile-confirmed-readiness.md) derives saved physical totals after explicit Seller confirmation, with shipment-only edits, atomic assigned-capacity checks and separate Driver measurement provenance. Legacy measured readiness remains available; physical packages have no invented legacy-equivalent conversion. Migrations183–185 are applied; independent Rohan/hosted acceptance remains separate.

Implemented 12 December 2026 for [the regression card](https://trello.com/c/BiSb6yto).
[Original acceptance/history](https://trello.com/c/29DzPDVL) remains intact;
[Rohan's separate QA](https://trello.com/c/w4i4uh7k) covers real-account acceptance.

## Checkout

Unavailable actions expose a nearby `ActionHelp` list through `aria-describedby`,
with polite status announcements. The helper deduplicates messages and wraps on
mobile. It does not decide server authorization or compute a price.

Standard checkout checks the actual buyer, cart/items, geographic gate, city,
address, confirmed receiver, current freight preview, negotiated-cart separation
and any already-created order scope. Parent cart/freight errors and refresh states
are passed as reasons rather than only an opaque disabled boolean. An unchanged
background cart refresh preserves the mounted dialog/draft but pauses a new
checkout action until the cart read completes. Existing in-flight writes are not
cancelled just because the cart is refreshing.

Both Demo advance and direct-bank entry actions reference the same current help.
Inside the dialog the final action separately explains missing explicit consent;
price or payment-mode changes still require renewed consent. Demo remains one
simulated 20%-of-total advance; direct-bank entry creates/reopens a priced order
and does not transfer money or record a demo advance. A failed readback retains
the saved-order link and retry receipt.

Accepted-agreement checkout describes missing buyer/gate/receiver and pending
lookup/conversion beside Open order with freight calculated. City/address field
requirements remain consistent with the destination form. Existing-order lookup,
exact accepted terms, duplicate locks and account-scoped retirement remain.

The named receiver must be explicitly confirmed; the current contact contract
allows an explicitly absent phone. Guidance must not invent a mandatory phone or
promote a saved gate/account phone into a receiver declaration.

## Seller packing, staging and pickup

| State                                 | Guidance and permitted action                                                                                                                                                                       |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Missing packing/profile/version/items | Seller repairs listing-linked matching-unit profiles, selects each booked item and saves packing; missing order details/version require refresh. No inferred plan.                                  |
| Invalid measured totals               | Upfront positive weight/volume/package-equivalent and positive whole-package-count instructions. Submit stays enabled where otherwise permitted to reveal specific field errors; the draft remains. |
| Stale order or unresolved write       | Explain the hold beside the action. A read-only Refresh current order state action reconciles before another mutation. Packing selection/drafts remain mounted but saving is also held.             |
| Pickup readiness loading/error        | Wait for the current read, then refresh pickup prerequisites on failure; session/access failures are distinct from cargo validation.                                                                |
| Server false with explicit blocker    | Show the server's responsible role and required action without inferring readiness.                                                                                                                 |
| Server false with no blocker          | State that current permission is not confirmed; offer refresh and owner follow-up. Issuance stays disabled.                                                                                         |
| Reissue cooldown                      | Show remaining seconds and local earliest request time. Keep the unexpired in-memory private code visible only in the current entitled view. The server still enforces its own limits.              |

Unknown write retries retain the same path/body key. A successful read-only
reconciliation does not clear an unknown attempt's key; a known accepted write
may retire that key after successful readback. Duplicate locks, server read
validity and mounted-scope guards still apply. The UI never stores a pickup code
in Query cache or claims success from an uncertain response.

Seller-managed delivery describes setting/owner checks, actual vehicle/Driver
declarations, required goods-credit/order release and Fleet-claim checks. An
existing Fleet trip or incomplete cargo has a concrete next step. Its server
eligibility checks remain authoritative. Delivery proof and independent Buyer
receipt remain separate, with shared busy/uncertain guidance.

## Error and release boundaries

401 explains sign-in and reopening the same operation; 403 explains business/access
resolution; 400/422 retain server validation detail with correction guidance.
Other/network failures explain refresh and same-operation retry without duplicating
an order or dispatch. Authorized drafts are retained; a real actor/business/access
change must still retire private state. No API contract, schema, env or deployment
change is required. Hosted activation remains behind the 13 December account gate.

See [verification evidence](../testing/vendor-action-guidance-2026-12-12.md).
