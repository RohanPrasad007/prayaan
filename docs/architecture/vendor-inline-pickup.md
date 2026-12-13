# Inline Seller packing, readiness and pickup PIN

Implemented for [the single-page pickup card](https://trello.com/c/bwHWuiqX). The Seller uses one **Prepare & hand over cargo** panel for each own consignment on `/orders/:id#pickup-:consignmentId`. There is no preparation page hop or second issuance handler on Order Details.

## Explicit steps

1. **Review packing.** The saved version, physical package count, reserved gross-weight allowance and external volume remain visible, together with the immutable booked pickup gate. Missing/failed packing reads have explicit recovery. Existing listing-linked selection and allowed shipment-only correction are reused. Planning allowances are never relabelled as measured weights or proof of physical fit.
2. **Confirm ready.** The Seller explicitly confirms physical packing/staging at that gate, using the existing profile confirmation or legacy actual-measurement form. Saving packing alone never marks cargo ready. Successful readiness becomes a persistent completed step, with saved packing still visible. Commercial quantities, accepted prices, allocation and packing calculations are unchanged.
3. **Generate Driver pickup PIN.** A fresh prerequisite read separately reports cargo staging, accepted freight and a live Fleet assignment. Blocker text names the responsible role. Issuance is explicit, single-flight and checked again on the server; readiness or focus never triggers issuance. Assignment alone never proves pickup/loading, and pending acknowledgement remains distinct from Driver execution.
4. **PIN and reissue.** A successful explicit response shows the locally held six-digit secret, remaining expiry and minimum reissue cooldown. The PIN is shared only in person with the assigned Driver. This flow is separate from Buyer delivery PIN receipt and the separate seller-managed receipt path.

The shared `ConsignmentFulfilment` implementation serves the main page. Its legacy `/orders/:id/fulfilment#cargo-:id` entry uses link mode for Seller pickup, pointing to the exact main-page panel. The legacy route retains buyer receipt, documents, contacts, e-way and seller-managed delivery. It reads the explicitly selected business rather than relying on a later active-business lookup.

## Non-secret server timing

`GET /api/v1/consignments/:id/pickup-code-readiness` keeps its Seller membership check and returns `tripId`, `serverNow`, `codeState`, `challengeId`, `codeExpiresAt`, `reissueAt` and `retryAfterSeconds`, alongside the separate prerequisites and blocker. State is NONE, ACTIVE, EXPIRED, REVOKED or VERIFIED. Reads select only metadata, never a plaintext PIN or its hash. An old-trip or replaced-Driver challenge is retired for current display. Terminal cargo and ambiguous current-trip links block issuance. Verified pickup is not silently reset.

`POST /api/v1/consignments/:id/pickup-code` returns the explicit secret once, plus `issuedAt`, `expiresAt`, `reissueAt`, `serverNow`, trip/challenge IDs and the existing 300-second lifetime. Timing comes from the committed challenge timestamps. Issuance selects one operational trip with a live assignment, ignoring cancelled trip history and refusing ambiguous links. Existing Seller authority, freight, cargo, e-way/document and verified-handover checks remain. Minimum reissue is 60 seconds; a 429 includes structured timing details. No challenge hash, PIN or private Driver record is added to a GET response.

Vendor validates both projections and anchors server deadlines to response-receipt time, so an incorrect browser wall clock does not invent the remaining cooldown. A one-second timer updates display only. Prerequisite reads remain bounded at 30 seconds while active; focus revalidation is disabled for this query. At most one additional read per cooldown target refreshes permission when the timer elapses. Re-rendering never polls or issues a PIN.

## Failure and scope boundaries

PIN secrets stay in component memory, outside Query cache and browser storage. A reload can show the server's active challenge/cooldown but cannot recover the old secret or automatically replace it. If an issuance reply is lost, fresh non-secret metadata explains the active challenge and earliest explicit reissue; no automatic mutation retry is sent. A failed readback offers explicit reconciliation and blocks a new write while outcome is uncertain. Invalid/mismatched timing or trip identity is an unavailable result, never a fabricated PIN or countdown.

Order, readiness and saved-packing reads include actor/business/cargo context. Scope/version changes remount the operation; late old responses cannot reveal secrets or start another request. Existing transport generations and capability/ownership checks remain. Two consignments keep independent challenges and controls; a pooled sibling's aggregate progress cannot mark another cargo collected. Picked-up, delivered and cancelled cargo cannot generate a PIN. Existing Buyer receipt and direct-bank flows remain separate.

## Release and acceptance

No migration, environment/dependency change or actual shipment repair is needed. Release the API timing contract before the paired Vendor build; an older/incomplete API response leaves issuance unavailable with refresh guidance. [Verification](../testing/vendor-inline-pickup-2026-12-12.md) distinguishes local controlled fixtures from independent signed-in/Driver acceptance. Hosted activation remains the deferred 13 December 2026 gate under the existing Vercel account deployment block.
