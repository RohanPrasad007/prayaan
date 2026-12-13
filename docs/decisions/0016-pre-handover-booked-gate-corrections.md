# ADR 0016: Booked-gate corrections before handover

Status: Accepted. Confirmed by Lakshay on 10 December 2026.

## Context and decision

Saved-gate edits must not silently move booked cargo or leave old freight,
e-way evidence and Driver routes applicable to a different shipment. Support
destination changes **before pickup only**. Reject changes after consumed
handover codes, any loading/unloading measurement or departure. Live rerouting
needs a separate approved policy. The same protections apply to a seller's
correction of a legacy booked pickup gate.

The buyer initiates delivery changes; the seller initiates pickup changes.
The owner selects its current user-confirmed gate version and supplies a reason.
Every affected buyer, seller and accepted/attached Fleet business explicitly
approves. A person owning multiple businesses must act separately for each.
An existing predeparture assignment must first be cancelled normally, releasing
its reservations. Final approval rechecks booking/trip versions, cargo and
participant sets, gate version and handover state under locks.

Applying a correction preserves booked contacts, archives/clears the planned
route, supersedes affected current non-demo freight, clears ETAs, revokes unused
pickup codes, releases active holds and resets internal e-way applicability.
Current internal bill records become CANCELLED; this does **not** cancel a
government-portal bill. Issued documents, measurements, old prices and payments
remain history. Fresh freight acceptance, e-way review and road planning are
required before dispatch resumes.

A Fleet owner may independently reset an eligible planned legacy route with a
reason and explicit invalidation acknowledgement. Archive full old evidence
first, preserve booked gates, then require fresh pricing acceptance and planning.
The Fleet gains no permission to move another business's booked gate.

## Alternatives and consequences

Automatic acceptance, silent geocoding, rewriting delivered history and moving a
loaded Driver's destination were rejected. Unknown coordinates stay unverified
until the owning business confirms a gate and parties approve its use.
Cancellation/rebooking remains available when parties will not agree. Provider
car geometry does not certify truck access.

See the [implementation/inventory](../architecture/booked-gate-corrections.md)
and [verification record](../testing/booked-gate-corrections-2026-12-10.md).
