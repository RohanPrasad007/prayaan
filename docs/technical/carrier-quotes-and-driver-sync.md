# Carrier quotes and connected driver sync

**Scope:** the freight section records the still-supported legacy carrier-quote
contract. The current hackathon journey uses [VT-calculated pooled freight](../domain/pooled-freight.md)
instead. A buyer must not be told to solicit a Fleet bid to complete that pilot.
The Driver outbox section remains applicable; online audited measurement
corrections and receipt codes are not queued.

## Current freight workflow

The [12 December decision](../decisions/0017-retire-vendor-freight-bidding-proposal.md)
retires the optional Vendor Fleet picker, quote broadcast, target-rate and
freight counter-offer proposal. The current order page does not ask the Buyer to
enter a Fleet UUID. Do not use the original 3 December instructions as the
current booking process.

VT derives the published platform freight from authorized packing and road
inputs. New orders follow the [upfront checkout contract](../architecture/upfront-checkout-freight.md):
show the actual goods/freight/total, obtain explicit current-price consent and
use the selected payment workflow. The simulated advance remains bookkeeping,
not real funds settlement; the separate [direct-bank release](../api/direct-bank-payment-handoff.md)
requires payee confirmation of bank credit. Neither workflow makes a new Fleet
bid a prerequisite.

Fleet reviews the displayed accepted job amount and actual physical fit/access,
then claims an eligible job. The Fleet `/quotes` page explains the published
tariff and links to available jobs. Changed cargo/addresses require the existing
repricing and explicit Buyer reapproval; joining another pickup does not silently
change an accepted amount. Physical readiness, assignment, documents and Driver
handover retain their separate authoritative gates.

## Retained legacy carrier-quote contract

Existing authorized invitation/submission/acceptance APIs and previously
accepted carrier-quote history remain for compatibility. A legacy invitation is
not a new public Fleet directory or permission to browse private rosters. API
quotes still belong to their authoring Fleet and require authorized Buyer
acceptance under current state/cutoff guards. An accepted historical quote is
readable in the Vendor freight panel without exposing a new price editor.

No current Vendor picker, quote broadcast or counter-offer UI is promised. No
quote endpoints, stored prices, payment records or goods/RFQ negotiation features
are removed by retiring this proposal. The original legacy API migration and
historical test references below remain implementation lineage, not evidence
that current hosted clients require or expose carrier bidding.

## Android driver outbox

Connected mode uses `expo-sqlite` for a persistent outbox. Trip start, text
incident reports, and load/unload quantity events with previously uploaded
photo evidence are written to the device before their first server attempt.
Each entry has a stable idempotency key, driver and trip IDs, payload, status,
attempt count, and timestamps. The server receives the same key on every
retry. The app attempts replay immediately, when it becomes active, every 30
seconds while active, and from the Sync Queue screen. Actions are replayed in
creation order and a failed action blocks later replay until resolved.

The UI calls an action **server confirmed** only after a successful API
response. Network failures remain **saved on this device**. Server 4xx
rejections become visible conflicts. The queue is scoped to the signed-in
driver ID, and replay checks the current server driver session before sending.
Signing out hides that driver's queue until the same driver signs in again.

The [scoped Driver client](../architecture/app-identity-context.md) also requires
the original Driver to be verified in memory at the mutation POST boundary.
A switch between dashboard readback and POST retains the original operation/key
as retryable; no action is reassigned or confirmed under the replacement account.
The stored active-Driver preference alone never authorizes replay.

For a quantity definitively rejected by the server, a **new deliberate submission** may use a fresh idempotency key after review of current business state. `ApiEvidenceRepository` clears that conflicted fingerprint; SQLite deduplication permits a new-key load attempt only when the old row has the existing persisted server-rejection provenance, is nonretryable/conflicted and contains no server acknowledgement. The old conflict remains an audit record and batch replay still skips it. Identity conflicts, partially acknowledged/confirmed writes and unknown/network outcomes are never replaced through this path. Unresolved writes keep the original operation/key and reject edited payloads, including after repository restart. New submission still requires authorized readback and a current server Driver session; it never approves variance or bypasses API policy. See [focused retry evidence](../testing/driver-quantity-conflict-retry-2026-12-11.md).

OTP verification, SOS delivery, payment, and official e-way issuance are not
queueable. Photo evidence upload still requires connectivity. A text-only
incident can be queued, and load/unload events can be queued only after their
matching evidence upload has been confirmed. The app blocks the next loading
or delivery step until the quantity event is server confirmed. Trip start
relies on the server's state validation and
idempotency response for conflict detection. Background delivery while the
app is killed is not claimed; immediate attempts and foreground replay are the
reliable path. Expo documents SQLite persistence across restarts and warns
that background tasks are deferred: <https://docs.expo.dev/versions/v58.0.0/sdk/sqlite/>,
<https://docs.expo.dev/versions/v58.0.0/sdk/background-task/>.

## Verification

The migrations include `20261203009500_carrier_freight_quotes.sql`,
`20261203009600_one_current_carrier_quote.sql`, and
`20261205010100_quote_confirmed_orders.sql`, and
`20261206011200_pickup_freight_cutoff.sql`, and
`20261206011300_quote_lock_before_pickup_check.sql`. Migration application and current release evidence are tracked in
[status](../status.md); this decision introduces no migration. The connected quote revision test exercises
demo rejection, carrier submission, buyer acceptance, revision, immediate
advance, and post-advance acceptance against a disposable database. Driver Jest tests verify
SQLite queue persistence across repository instances, duplicate key handling,
real server replay, conflicts, driver scoping, and rejection of OTP queueing.
