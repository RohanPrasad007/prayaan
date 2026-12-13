# 0015: Platform-priced two-order on-route pooling

Scope superseded on 12 December 2026 by [ADR0018](0018-repeated-whole-consignment-pooling.md). The original reasoning and dated pilot evidence below remain historical.

Status: Implemented pilot recorded from PR #420; device/deployment acceptance
is separately evidenced. Date: 9 December 2026.

## Context

The approved hackathon flow collects a second seller's cargo on a travelling
truck for a different buyer. Another simultaneous assignment, Fleet bidding
and owner-entered arbitrary detour numbers did not match this journey.

## Decision

Use Buyer-accepted configurable VT cargo-share × own-road-distance pricing.
Keep accepted prices fixed; update ETAs when one ready whole consignment joins
an eligible single-load `IN_PROGRESS` trip. Check uploaded GPS, road geometry,
capacity, compatibility and deadlines. Fleet reviews physical fit/access and
claims atomically. Previews reserve nothing; first successful claim wins.

Each seller code precedes loading. Each buyer receipt follows saved quantities
and READY cargo/signed-proof photos. Receipt and final Buyer sign-off are
separate. Driver typo corrections are online, audited and revision-checked
before unload handover preparation.

## Consequences and supersession

The pilot retains one assignment and two whole consignments. Scheduled cargo,
repeated insertion, splitting and automatic nearest-truck fan-out remain future.
Road estimates are not truck certification; fixtures do not prove inbox/native
acceptance. See [current contract](../domain/pooled-freight.md).

This records the narrow audited UNLOAD correction exception to the immutability
baseline in [ADR 0013](0013-weight-tolerance-and-assessment.md). It does not
allow pickup editing, Driver self-approval or commercial rewrites. Original
history and Fleet review remain protected. [ADR 0014](0014-trip-document-packet.md)
still governs private documents. Legacy carrier-quote APIs remain separate.

## Alternatives

Fleet bidding and owner-entered detour budgets were rejected for this pilot.
Reservation countdowns and a general split-load marketplace were deferred to
keep the approved hackathon scope bounded.
