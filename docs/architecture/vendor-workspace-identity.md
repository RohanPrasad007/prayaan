# Vendor workspace identity and scoped sessions

Implemented 11 December 2026. Vendor has one authenticated person and one
server-validated Vendor business at a time. A BUYER-only or SELLER-only business
is valid; Fleet membership, membership ordering and cached merchant data cannot
select a Vendor workspace.

## Authority and entry points

The Better Auth client uses `/api/auth/vendor`, browser credentials, no-store
reads and `X-VT-App: vendor`. Restoration checks actual session identity and
expiry, then `/api/v1/me` and `/api/v1/app-context/vendor`. OTP completion also
requires the matching person and canonical projection before opening private UI.
The Next proxy forces Vendor scope, drops bearer credentials and relays only
Vendor session/account cookies, including their Secure/chunked forms. Other auth
scopes are rejected. Protected JSON and API document requests use Vendor scope;
signed Storage requests omit session credentials.

`READY` supplies the exact business name, ID and permitted BUYER/SELLER modes.
`AMBIGUOUS` presents only authorized choices and revalidates the selection.
`ACCESS_DENIED` cannot become onboarding. Only `ONBOARDING_REQUIRED` authorizes
new-business setup; a failed/429 read offers retry without authenticating cached
data. Existing eligible setup reuses the resolved business. Lost-create recovery
requires unique actor-owned candidate evidence and a fresh canonical readback.
Deep links accept only internal destinations. Private pages hide during cold resolution, explicit workspace selection and unconfirmed recovery;
public catalogue/support remain available after a failed identity read, with no
private business authority granted.

## Local state and races

`VendorProfile.id` is the person ID; business ID is separate. Query and workspace
providers are keyed by person plus validated business. `getActiveBusinessId()`
reads an in-memory validated scope only. New values use `prayaan_*` storage keys with guarded reads/removal of historical
`vt_*` keys; neither namespace grants authorization. See the
[branding compatibility contract](app-branding.md). Business preferences are
per person; transaction mode preferences are per person/business and checked
against current capabilities. Dashboard query parameters cannot grant a mode.

Visible tab/app/DevTools return performs coalesced **background revalidation**.
Once authority (including a known anonymous state) has been confirmed, a focus
check does not set the full resolution blocker, retire the transport generation
or clear validated business scope. Unchanged authorization preserves mounted
forms, Query cache, transaction mode and active request/write responses.

`vendorIdentityKey` compares person, profile status, canonical context state,
selected business/capabilities, authorized choices and Vendor membership
IDs/status/role/capabilities. It sorts sets and excludes names, phone/email and
refresh timestamps. A real boundary retires old requests, clears prior private
preferences and remounts the complete private subtree, including same-business
role/capability changes. An unchanged anonymous check also preserves OTP entry
and active OTP requests. Cold load, explicit workspace selection/auth changes
and recovery without validated authority remain blocking. An explicit business choice supersedes a pending background check; its older reply cannot undo the choice.
Transport generations reject late auth/JSON/PDF/upload results after a boundary.
A protected API401 expires visible identity. Logout clears local private state
immediately and revokes only Vendor; failure offers explicit revocation retry
and prevents restoration from repopulating the cleared account. Uncertain
commercial mutation idempotency keys are retained for outcome reconciliation,
not regenerated to repeat a possible successful booking.

`getMe` has a 30-second resolution deadline. A late timed-out session/profile/context
read cannot save identity or start the next stage. This bounds client waiting;
it does not claim to cancel work already received by the server. Failed checks
(including transient failures/429) intentionally fail closed: retire authority,
hide private state and offer explicit retry. A focus retry after failure is
blocking until a fresh canonical resolution succeeds; it cannot briefly reveal
an unresolved scope by clearing the error. No write is automatically replayed.
See [focus verification](../testing/vendor-focus-refresh-2026-12-11.md).

No database, environment or dependency change is required. The canonical backend
session migration164 remains applied. The legacy API compatibility endpoint is
retained until independent three-app acceptance; this client no longer uses it.
See [shared contract](app-identity-context.md) and
[verification and QA boundaries](../testing/vendor-workspace-identity-2026-12-11.md).

The [12 December Query migration](../testing/vendor-query-migration-2026-12-12.md)
extends this boundary to freight readiness, direct order/agreement lookups,
shared cart additions and scoped operational mutations. Record keys include the
actor/business/resource; stale lookup revisions and component lifetimes prevent
old completions from notifying or refreshing a replacement account. Failed
freight refresh retains the last confirmed display but blocks stale writes.
Mutations do not automatically retry commercial actions; financial and upload
controllers retain their own confirmation/readback and uncertain-outcome state.

## Dashboard mode and order authority — 12 December 2026

Dashboard presentation reads the shared WorkspaceProvider mode; there is no
separate visual tab state. A permitted explicit `/dashboard/seller` or
`/dashboard/buyer` selection wins over the actor/business saved preference.
The base `/dashboard` accepts `tab=seller|selling|buyer|buying`; other pages do
not interpret arbitrary `tab` values as workspace selection. Explicit tab clicks
update the saved preference and canonical Dashboard query when a URL selection
is present. Reload and browser navigation use the same resolver. A URL never
grants a capability, and an unpermitted mode falls back to the currently allowed
selection. Same-scope focus revalidation retains it.

Mode is navigation preference. Order actions require the current business's
actual relationship plus its current capability: a supplier with SELLER may
manage only its own consignments even if Buying was its saved mode. The actual
buyer with BUYER may use freight/payment-readiness and receipt controls even if
Selling was its presentation. Another business's membership grants neither.
CarrierQuotePanel independently checks the exact buyer ID before mounting reads.

Seller cargo now uses the per-consignment **Prepare & hand over cargo** panel directly on Order Details. Saved packing review, explicit readiness and Driver pickup PIN are distinct steps. The former fulfilment detour now links back to the exact main-page panel while retaining delivery/document surfaces. See [inline pickup policy](vendor-inline-pickup.md). Saved packing, versioned writes, physical fit and commercial/assignment/document guards remain required; assignment never proves staging or collection.

Order detail private state is keyed by actor/business/order. Pickup requests are
single-flight, validate returned code/expiry and retire late results at a scope
boundary. A failed/in-flight order or readiness read blocks issuance; same-scope
mode selection does not retire a legitimate fulfilment draft. Missing permission
has guidance rather than an empty related-party section. No API permission,
database migration, environment variable or dependency changes are introduced.
See [verification and Rohan acceptance](../testing/vendor-selling-pickup-2026-12-12.md).
