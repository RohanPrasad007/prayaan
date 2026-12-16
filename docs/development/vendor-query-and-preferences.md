# Vendor server data and workspace preference

[Direct-bank reads/forms](../architecture/vendor-direct-bank.md) use viewer/business/cargo/order keys and zero inactive retention for bank accounts/instructions/events; none is persisted through Query preferences. Only opaque SHA-256-scoped idempotency keys are stored across reload. Explicit refresh/readback handles uncertain financial outcomes, while a scope lifetime guard stops delayed writes across account/business changes.

**Runtime boundary:** References below to explicit Vendor/Fleet mock mode describe isolated tests and earlier migration stages. Current shipped web apps use connected repositories and do not expose a local demo mode. Driver runtime also binds API adapters, with a separate local SQLite outbox and Help draft recovery.

The catalogue product read now uses the same Query provider. Filter values are
part of the query key, so revisiting a fresh filter reuses its result and
changing filters fetches the matching list. API failures remain visible to the
catalogue screen; the hook does not replace them with mock results. The
distinct filter metadata still follows its existing service path.
Successful listing create, publish, and price-edit callbacks invalidate this
catalogue prefix alongside owned listings, so a return within the freshness
window reloads changed market data.

The vendor app has one `QueryClientProvider` inside the authenticated app tree. It clears cached server data when the authenticated user changes. Owned listing query keys include both the user ID and active business ID, so a business switch cannot reuse another business's listings. The listings page uses TanStack Query for the API-backed owned-lots read and shows an explicit retry action on failure. The price edit dialog uses a mutation; successful changes refresh the listing query and quota display through the page callback, while failed changes stay in the dialog with an error.

Vendor notifications are account-wide on the API: switching business does not create a separate inbox. The business part of the cache key partitions client reads only. Fleet notifications, in contrast, require the selected business for list, unread count and mark actions.

The notifications page and shared header now use one user- and business-scoped
query key instead of separate notification fetches. Connected
read failures show a retry action instead of an empty-state success. Mark-one
and mark-all actions use mutations; their success updates and invalidates the
matching cache entry, and failures leave unread state intact with an error.
Mutation variables carry the original key so a business switch during an
in-flight action cannot update the new business's cache. The connected adapter
propagates API failures rather than treating them as empty or successful data.
The header shows an unavailable message in its dropdown if the shared read
fails, and a failed header mark action surfaces through a toast. Client-side
navigation invalidates the active notification key so the persistent header
refreshes new alerts as the user moves between vendor pages.

The subscription page now uses a user- and business-scoped Query read for plan,
entitlement, and transaction history, with independent queries so an owner-only
payment-history 403 does not hide the entitlement. Connected mode displays the API's single
`BUSINESS_MONTHLY_DEMO` plan (₹899 for 30 days), loads the real demo transaction
ledger, and shows a retry action when any required read fails. Checkout reports
success only after `/api/v1/subscriptions/demo` succeeds; API errors remain in
the dialog. Failure and pending scenario triggers, along with entitlement
override controls on subscription and listing pages, are visible only in mock
mode. The connected backend exposes no cancellation or expiry simulation API.
The connected order payment adapter now requires the API's `SUCCEEDED_DEMO`
receipt for both advance and balance. It maps the returned minor-unit amount,
reference, and timestamp and propagates API failures. The checkout modal keeps
mock-only failure and pending controls out of connected mode and does not
show a success receipt for an unconfirmed mock payment. Connected checkout
creates the order and submits the simulated advance in one dialog. Its preview
contains no unaccepted freight; the API receipt supplies the actual recorded
amount. A hosted end-to-end run with an authorized buyer and carrier quote is
still needed; local tests establish the adapter and UI behavior.
The checkout modal retains the newly created order ID while it is mounted.
If an advance request fails, retrying with the same business, cart pricing,
destination, receiver, and freight allocation pays that order rather than
creating a second one. Changing those inputs starts a new order. This protects in-page retries;
recovery after a page reload or an ambiguous network timeout still needs a
separate order lookup or stable server idempotency key.

The cart page now reads validation through a user- and business-scoped Query
key and refreshes it after quantity, removal, sample, and clear actions. The
checkout page reads the cart through its own Query key and calculates freight
under a key that includes the cart's priced item fingerprint and selected destination.
In connected mode that client calculation is labelled an illustrative preview.
The connected checkout creates an order and records the demo goods advance
immediately. A carrier quote is optional at that point; only freight explicitly
accepted before payment enters the advance. A later accepted carrier quote is
added to the remaining balance, calculated as the current order total minus
the recorded advance. The page shows retry
actions for cart and freight preview errors. Changing the destination cannot
keep the prior destination's estimate or payment action. In connected mode, the cart
adapter propagates read, removal, and clear failures instead of showing a
fabricated empty or cleared cart. Sample-cart controls are mock-only, and a
connected cart load no longer claims that all lots were stock verified; order
placement still performs the authoritative server checks. A stale business
403 is surfaced to the selected workspace instead of silently switching the
cart operation to a different buyer business.
Background cart refetches with unchanged priced items keep the checkout dialog
mounted, preserving its pending order ID for payment retries. Negotiated items
are removed by their distinct cart item ID, so a server lot with the same
listing ID is not removed by mistake.

Connected trade conversations now require the offer API for list and detail
reads. A failed read no longer presents cached browser conversations as current;
the messenger shows a retry action, and failed order-status reads cannot mark
deals unpaid by substituting an empty order list. Creating, countering,
accepting, rejecting, and withdrawing offers only report success after the
server confirms the change. A confirmed create returns the server's ID and
status directly, so a failing follow-up detail read cannot cause a duplicate
submission on retry. Mock mode remains on the separate mock service.
The connected messenger keeps counter terms in the dialog after a failed send,
does not lock or withdraw an offer locally after an API error, and does not
navigate to the cart if offer conversion fails. These actions show the API error
so the user can retry. Mock mode retains its local demo transitions.
Connected chat sends now require a server offer ID and a complete API message
response. The adapter no longer writes a parallel browser thread or creates an
offline message; API rejection stays visible to the messenger for retry.
The messenger now reads conversations and matching order status through a
user- and business-scoped Query key. It uses the same cache for confirmed and
short-lived optimistic updates, while local state holds the selected thread,
draft text, and dialog controls. A workspace change cannot display the prior
business's conversations; a failed read shows a retry action. The active thread uses private participant-scoped Realtime invalidations, reconciles every 30 seconds while subscribed, and falls back to 3.5-second polling when the socket/grant fails. See the [Realtime runbook](../operations/realtime-trade-chat.md).

Connected order detail mapping now creates advance and balance receipts only
from `SUCCEEDED_DEMO` payment records with a server ID, amount, method, and
reference. Browser escrow flags, pending/failed records, and a confirmed order
status cannot manufacture a receipt. A confirmed order status can still label
the advance paid in a list summary when the list API does not include payment
history; its invoice shows the reference only after detail data supplies the
receipt. Connected offer status and trade chat no longer use browser escrow
flags to override an unpaid API response. Mock mode retains its local demo
state. Full signed-in payment and order journeys remain for the later test pass.

Connected cancellation reports a rejected consignment transition instead of
swallowing the error. Connected self-dispatch returns only the API response and
propagates failure. Order details ignore historical browser dispatch and
cargo-ready flags, and marking ready no longer writes a browser flag. The
pickup-code path now returns only an API-issued code in connected mode. It no
longer reads browser code storage, stages cargo automatically on a code error,
or invents a deterministic code after an API rejection. Explicit mock mode
uses its own demo code provider. Codes are requested at the dock instead of on
page load and disappear from the page when they expire.
Cargo staging requires the seller to enter weight, volume, package count, and
package equivalents. The connected request sends those values without demo
defaults or a location inferred from a display string; the API uses its booked
pickup origin.
The connected fulfilment route now executes server-backed measured staging, pickup prerequisites and codes, self-dispatch settings/transport/proof and independent buyer receipt. Query keys include actor/business/order/consignment as appropriate; transient OTPs and duplicate-submit locks stay in component memory. See the [current workflow](../architecture/vendor-seller-fulfilment.md). A failed write plus failed refresh blocks another action; accepted writes require authoritative readback. A sibling cargo's status cannot imply pickup of this cargo.
Connected checkout now stops if a negotiated offer or RFQ cannot be converted
to an order. It keeps the negotiated item for retry and does not place a
regular-price cart order as a fallback. A negotiated item must be checked out
alone until mixed-cart conversion has a defined backend workflow. The temporary
accepted-offer cart draft is now keyed by signed-in user and buyer business.
The old global browser key is ignored, so switching
users or businesses cannot show another buyer's draft. Only the server can
confirm offer conversion, order creation, and payment.
Connected vendor issue routes use the consignment dispute API for reporting,
lists, detail, and buyer/seller replies. The order detail links to this flow;
its old mock report action runs only in explicit mock mode. Evidence uploads,
status resolution, and settlement still need backend contracts and product
policy. The trip incident API remains a separate transport workflow.
RFQ detail reads now use a user and business-scoped Query key. Award and order
conversion use Query mutations; awarding invalidates both the detail and list.
Read and mutation failures stay visible in the page, and an API 404 retains the
RFQ not-found state. A signed-out visitor sees a sign-in link instead of a
permanent loading skeleton. Mock RFQs still use the explicit mock service.
Catalogue lot detail now reads through a user and business-scoped Query key.
An API failure offers retry, while a real 404 remains a not-found state. A
signed-out visitor gets a sign-in link; explicit mock mode keeps its demo lot
service. A failed refresh hides any cached lot so its old procurement controls
cannot remain actionable. Procurement actions remain in the existing card and
are not changed by this read migration.
Connected payment adapters and trade chat no longer write browser escrow-paid
flags as a second payment ledger. After payment, connected trade state is read
again from the API. Browser paid flags remain in explicit mock mode only.

BUYER/SELLER mode preferences are scoped by authenticated person and validated
business, then rechecked against the canonical current capabilities. Missing or
revoked preference selects the first permitted mode; a seller-only business
cannot become BUYER. The old unscoped preference is no longer imported. Query
providers remount on person/business changes; same-context focus resolution
preserves drafts while hiding private content until identity is confirmed. See
[Vendor identity](../architecture/vendor-workspace-identity.md).

Run `npm run test -w apps/vendor-web`, `npm run typecheck -w apps/vendor-web`, `npm run lint -w apps/vendor-web`, and `npm run build -w apps/vendor-web` after changing this path. The current migration covers owned listings, price edits, catalogue products and detail, buyer order lists and detail, RFQ list and detail, dispute list and detail, notifications, and subscription reads; other vendor reads and mutations still use their existing services and are follow-up query slices.

## Buyer and Seller dashboards

Dashboard reads are keyed by authenticated user, business and workspace mode. The dashboard selects the Buyer or Seller summary list before hydrating at most 15 recent orders; partial failures and additional records remain explicit. Metrics describe loaded records rather than complete business totals. Per-consignment lifecycle distinguishes awaiting pickup from cargo actually in transit, including mixed-stage pooled orders. Unknown money stays unavailable, and stale or failed reads cannot imply readiness. Actions link to the authorized order, consignment, offer or listing; financial and handover writes remain on their existing screens. See [dashboard verification](../testing/ux/vendor-dashboard/verification.md) for scoped evidence and remaining acceptance.

## Seller inventory workspace

Listings keep publication and stock as separate server facts, distinguish genuine inventory emptiness from filtered results, and show the linked packing declaration version rather than assuming the latest library version. Inventory remains readable if subscription or price-allowance reads fail; dependent writes stay blocked until their checks succeed. Publication locks duplicate actions, verifies the exact returned published lot and business, and requires a successful refresh after uncertain outcomes. The selected listing alone opens packing review. Account/business changes retire scoped inventory and action state. See [Listings verification](../testing/ux/listings/verification.md) for evidence and acceptance limits.

## Listing creation and sectioned management

Create collects Product,Price/stock,Packing,Pickup and Review before submitting. Step navigation retains mounted drafts; success supports a complete Create another reset. The endpoint has no create idempotency contract,so an ambiguous response stops resubmission until the Seller reconciles My listings. Publication blockers remain visible when creation saved a draft. Management separates Stock,Price,Packing,Pickup and read-only Product; independently saved sections preserve other drafts and booked snapshots. Stock/price outcomes require exact record,business and value readback; ambiguous outcomes require a section refresh. Price allowances reuse the authenticated-user/business Query key. Scope changes retire previous drafts/actions. See [workspace verification](../testing/ux/listing-workspaces/verification.md).
