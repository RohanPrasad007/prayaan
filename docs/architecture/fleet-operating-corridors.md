# Fleet operating bases, coverage and booked road data

Dispatch now records affirmative road/physical consent with optional notes;
booked stop-order consent stays separate. Effective dates remain visible behind
optional schedule editing. Migration174 preserves reviewer/time/provenance while
removing note-length gates. [Current confirmation contract](dispatch-review-confirmation.md).

Implementation card: [canonical corridor and stop rollout](https://trello.com/c/boZuJQ9o).
This guide describes the implementation; hosted and independent device acceptance
remain separate from local tests.

## Three different location records

| Record                                        | Meaning                                                                                        | What an edit changes                                                                                      |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Business profile / postal address             | Company and contact details                                                                    | The profile only; it does not establish a dispatch gate                                                   |
| Operating base and service corridor           | Fleet-owned confirmed gates and directed endpoint coverage                                     | Future coverage configuration; existing corridor snapshots change only after an explicit versioned update |
| Booked pickup / delivery and saved trip route | Consignment snapshots approved by the commercial parties, ordered stops and provider road legs | Only the approved pre-handover correction/reset workflow; completed history is preserved                  |

Fleet **Operating areas** (`/service-areas`) is linked from the sidebar and
profile. Successful onboarding goes there after creating the Fleet business.
City/state are entered explicitly; no city centre or default operating city is
invented. Missing setup does not silently register broad coverage.

## Configure an operating base

An active Fleet owner creates or revises an `OPERATING_BASE` using the existing
versioned business-location API. Enter the exact address, optional building,
gate, landmark and access instructions, and a latitude/longitude within the
supported India bounds. Search and reverse labels are optional, attributed
suggestions. They never verify ownership, truck access or the physical gate.

The owner must explicitly confirm the pin. Saving a draft and confirming it are
separate transactional writes: confirmation creates the next immutable version.
If confirmation fails, the draft remains visible. The mounted editor reuses its
draft/version and confirmation key on retry, and reuses its create key after a
lost create response. A stale revision requires reloading and reviewing the
current gate. Editing a field clears the operator's pin confirmation.

Readers are allowed to inspect the selected business's data; only active owners
can mutate it. Query caches and unsaved forms are keyed by actor and business.

## Directed corridors

Choose two distinct currently confirmed operating bases, their exact versions,
and a 1–200 km endpoint radius. The radius is **straight-line endpoint coverage**,
not road length. A→B differs from B→A. Different gates in the same city or PIN
are distinct identities; city names do not merge them.

Migration `20261210016700_canonical_fleet_corridors.sql` adds corridor versions,
two saved-location ID/version references and immutable endpoint snapshots.
Composite foreign keys prohibit referencing another business's base. Partial
unique indexes separately preserve legacy city pairs and canonical gate pairs.
Existing spatial corridors cannot escape their endpoint radius by falling back
to a matching city name. Current open-pool discovery/claiming remains available
to eligible Fleets regardless of corridor setup; this change does not turn
coverage into an exclusive allocation or reservation.

Legacy city/raw-coordinate corridors remain readable and explicitly labeled.
They gain no confirmed provenance automatically. Upgrade one by choosing real
confirmed bases and submitting its expected corridor version. No booked cargo,
trip, issued document or completed journey is rewritten. A base edit leaves
existing corridor snapshots unchanged; the UI warns when their source versions
differ. A stale edit or delete returns a conflict. A duplicate canonical create
does not silently overwrite an existing gate pair.

Road geometry is requested explicitly for a selected canonical corridor. The API
uses the shared provider/cache/budget guard, then rechecks the corridor version.
Provider/quota failure is unavailable; a concurrent edit/deletion is a conflict.
There is no substituted distance or straight line. Car-profile routing is not
truck certification. See [operational locations](operational-locations.md) for
provider budgets and attribution.

## Dispatch stop editor and recovery

The initial assignment page builds stops from the selected requests' **real
consignment IDs and confirmed booked gate versions**. Identical gate/kind/version
snapshots may share a stop; same-PIN distinct gates do not. The operator can move
stops and must confirm the resulting sequence. Each pickup must precede its own
delivery. Loaded cargo membership is recalculated between adjacent stops.
The existing contract supports two to six stops and no empty repositioning leg;
an unsupported order is blocked explicitly, rather than approximated.

The client sends ordered booked stops, consignment membership, vehicle, trip
version and recorded physical-fit/road-access review. It does not send a client
distance, toll, rate card or provisional cargo. The server computes directed
provider legs and checks per-leg capacity, actual readiness/dimensions, accepted
freight, vehicle access review, conflicts, membership and current versions.
Incomplete weight/volume is surfaced before dispatch too. The service no longer
fabricates assignment IDs/deadlines or makes extra local resource-status writes
after the server assignment succeeds.

Dispatch is a sequence of individually transactional writes, not one transaction
spanning the network. Recovery therefore reads the authoritative trip and exact
request→consignment identities. It refuses ambiguous matches, another business,
unselected cargo, a different requested window, cancelled/completed trips, or
request IDs masquerading as cargo. Already attached selected cargo is skipped;
a lost attachment response is recovered only after a confirming server read.
An existing route is reused only when vehicle, ordered gate identities/pins,
provider source and each leg's cargo membership match. A conflicting saved route
requires explicit audit/reset/replan. Cancelled/completed assignments are not
returned as successful retries.

## Read and document surfaces

- Request detail shows booked gate identity, version and confirmation source.
  Its optional current road reference is separate from the fixed accepted
  freight distance/amount. A changed booking during calculation returns
  `STALE_BOOKED_GATES`; unavailable data does not receive a fallback.
- The price reference links operating areas and distinguishes tariff capacity,
  endpoint radius, current road reference and buyer-approved freight.
- Assignment detail reads the exact trip in the selected Fleet business. It
  shows ordered booked stops, saved leg distance/duration/provider/profile,
  observation and route version. Refresh errors retain clearly labeled last
  confirmed data. The SVG uses provider LineStrings only, without joining
  missing legs or substituting a basemap/chord.
- Document manifests and printable packet covers include each authorized
  consignment's booked pickup/delivery snapshots. Full saved trip road summaries
  are visible only to the Fleet or assigned Driver. Commercial parties never
  gain another pooled consignment's stops/legs. The revision digest includes
  visible gates and road provenance. Legacy/incomplete legs do not produce an
  authoritative total, and generating a document never reruns routing or repairs
  historical coordinates.

Authorized address changes invalidate the affected planning/freight state;
rebuild the provider route through [booked-gate corrections](booked-gate-corrections.md).
No live rerouting after handover, arbitrary repeated insertion, empty vehicle
repositioning or certified truck routing is introduced by this rollout. Those
remain in the [general routing Intake card](https://trello.com/c/AX1N9aS5).

## Coordinated release boundary

Migration 167 is not yet installed on the shared database: its gate-pair indexes
replace the unique index assumed by an older API's city upsert. It must be applied
with the matching API/Fleet cutover, deferred to 13 December. Until then, a newer
local API must use the migration in the controlled transaction fixture for
connected acceptance; do not mix new handlers with the old shared schema.
See [deployment](../deployment/README.md) for the guarded release commands.

## Verification

The [dated rollout record](../testing/fleet-canonical-road-rollout-2026-12-10.md)
lists current checks, limitations and the independent QA handoff. The
[API reference](../api/endpoint-reference.md) and generated OpenAPI define the
wire requests and errors. Migration history must match the same application
revision before running connected clients.
