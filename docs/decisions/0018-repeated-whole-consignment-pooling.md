# 0018: Repeated planned whole-consignment pooling

Status: Implemented in PR522; migration189 applied; independent native/hosted acceptance remains separate. Date: 12 December 2026.

## Decision

The approved [coordinating task](https://trello.com/c/RttRFgUU) supersedes ADR0015's ready-only, one-addition and before-first-unload scope. Allow saved-packing planning before Seller readiness and repeated whole-consignment additions, including after a completed drop releases capacity. Preserve physical pickup gates, completed history, fixed accepted freight and individual Buyer receipts.

Unknown readiness means waiting and conditional ETA, not a fabricated readiness deadline. Fleet may explicitly replan remaining stops or release an unpicked load with a reason, retaining its commercial commitment. There is no automatic skip or physical completion.

## Consequences

The implementation needs per-leg remaining occupancy, multiple audited revisions, locked revalidation, exact discovery, explicit Fleet recovery and Driver waiting states. A database forward migration precedes paired API/client release. Search/provider/payload limits remain explicit. Within-consignment splits, automatic matching, general invitation holds and truck-certified navigation remain separate.

See [architecture](../architecture/remaining-route-pooling.md) and [verification/release state](../testing/remaining-route-pooling-2026-12-12.md). The dated pilot results remain historical evidence and do not prove this extension.
