# Fleet advisory vehicle fit

The [remaining-route pooling extension](remaining-route-pooling.md) supersedes ready-only and single-addition pilot limits. Its migration and paired-client verification are tracked separately; general hold conversion remains outside this task.

[Implementation card](https://trello.com/c/Pjf44WXA). Request detail and select-vehicle read the existing private `GET /api/v1/transport-requests/:requestId/vehicle-fit-preview` for the current actor, resolved Fleet business and exact request. The client validates request/cargo/packing revisions, candidate identity, required physical/schedule review flags and `binding:false`. Malformed or stale responses are errors, never a passing default. Query keys partition actor/business/request/planning window; old data is hidden during refresh and failures. The panel refreshes every 30 seconds while mounted and offers explicit retry.

The panel displays separate payload kg and packed m³ reasons, missing Seller declarations, Admin vehicle/document review, availability, body/refrigeration/hazardous/length constraints, assessed time and cargo/packing versions. Full package geometry and physical access still require operator review; the current static endpoint does not publish the full packing-line snapshot. It returns at most100 roster vehicles, not an exhaustive supply search.

The optional paired local-time form converts explicit start/end values to ISO timestamps and asks the API about recorded reservations, planned trips and unexpired holds. Empty times mean NOT_CHECKED, not available. NO_RECORDED_CONFLICT is not a promise or reservation. RECORDED_CONFLICT remains visible as a blocker. An unchanged submitted window can be refreshed; clearing it returns to an explicit unchecked assessment. Time selection and Query state are partitioned by the current identity/request.

Ordinary driver-selection navigation requires both the existing local eligibility result and a current passing authoritative candidate with no recorded conflict. The preview neither accepts the request nor reserves/binds a vehicle. A later actual route/assignment must still enforce current compliance, physical fit, schedule and locked capacity. No first-fit acceptance or automatic claim is added.

Travelling trucks retain the approved two-order pilot's own backend preview and locked claim. The client now validates exact trip/load identity, positive revisions, exact string-paise freight and finite nonnegative remaining kg/m³ before displaying a usable calculation. Unknown, negative or mismatched data cannot enable a claim. The panel displays cargo/trip revisions and makes clear that the preview reserves nothing: claim revalidates current Seller packing, both capacity limits, road/windows, price consent and physical review. Existing same-request idempotency and uncertain-outcome recovery are retained. Freight display uses BigInt-backed exact paise formatting.

This does not implement the [general qualified-invitation and hold-conversion companion](https://trello.com/c/KLv6nEgl), arbitrary supply substitution or automatic 3D packing. Existing [packing/capacity boundaries](packing-capacity.md) remain authoritative. No API contract, schema, dependency or env change is required. [Verification and Rohan acceptance](../testing/fleet-advisory-fit-2026-12-11.md) separate local evidence from actual signed-in/hosted/device proof.

## Usable cargo length and saved packing (12 December 2026)

Fleet Add Vehicle requires an explicit **Usable cargo length (m)** declaration;
Edit Vehicle can fill a missing legacy declaration and detail displays its value
or “Not declared.” This is internal usable cargo length, not overall vehicle
length, and is not inferred from model, tonnage or volume. Creation API callers must also supply a positive length with at most two decimals.
Legacy rows may still have a missing field; matching a known package length then
fails closed with `VEHICLE_CARGO_LENGTH_REQUIRED`, not a false “package too long.”
An actually shorter declared vehicle still returns `VEHICLE_INCOMPATIBLE`.

Advisory fit, route commit, dispatch, reassignment and active pooling derive the
effective longest package from the consignment's **current saved packing
version**, taking the maximum of length/width/height in millimetres and dividing
by 1,000. A stricter explicit consignment requirement wins. No current listing
profile, previous packing version or guessed package orientation replaces that
snapshot. This read-time projection does not rewrite packing or commercial
terms. Final readiness independently validates it again.

Vehicle specification edits remain blocked during active assignments. A dedicated
**Complete missing vehicle details** action in Edit Vehicle can fill only a null
length for one AWAITING_ACK/ACKNOWLEDGED assignment before any load event. Fleet
enters the measured length in the normal length field, a 20–1000-character audit
note and explicit measurement/fit consent. The transaction locks the trip and
vehicle, rechecks assignment, saved packing, all reviewed route legs and capacity,
then writes only the missing length, increments trip revision and appends an audit
event. Existing lengths, other specifications, freight and packing cannot change
through this action. Failures leave the transaction unchanged. Idle vehicles use
the normal form. After loading/departure use supported operational recovery.

A physical-fit checkbox does not supply a missing measurement or override a
length/capacity failure. Length alone does not certify door clearance, width,
height, floor load or safe orientation; existing physical-fit review remains.

## Assigned edit workspace (12 December follow-up)

Vehicle detail reads publish `specificationEditLocked` and
`missingLengthCompletionAvailable` from a vehicle-specific assignment/trip/load
assessment. This does not rely on the paginated assignment roster or the vehicle's
manually selected availability status. One pre-departure assignment, no loading
record and a null length are required to offer completion. The mutation still
locks and revalidates current state.

The Fleet editor waits for both flags and refuses editing if they are missing or
the read fails. Assigned vehicles show a dedicated workspace without the general
specification form or Save Changes action. Eligible missing-length cases show
only the measured length, audit note, consent and completion action; existing
lengths and started trips stay read-only. Idle vehicles keep normal editing.
Disabled completion explains the first missing requirement and note character
count. Refresh reloads the state; no automatic write/retry is introduced.
