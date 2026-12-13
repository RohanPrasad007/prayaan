# Vendor consignment document packet

Implementation: https://trello.com/c/KPzcbTge. Order detail and the separate fulfilment page share one selected-business document panel per consignment. This replaces the earlier fulfilment-only e-POD widget. The [existing packet handoff](../api/backend-handoff-2026-12-07.md) defines issuer and authorization boundaries; no official document is fabricated.

## Scope and status

The panel requires an authenticated session, selected Buyer/Seller party business and valid trip/order/consignment IDs. No assigned trip produces an explicit unavailable state without a request. Viewer, selected business, trip and consignment scope Query and component state. It calls the narrow manifest route and validates one matching cargo, all four distinct document kinds, revision, known statuses and source/official fields with Zod. Incomplete, wrong-trip, extra pooled-cargo or denied responses fail closed; they are never treated as empty history.

Every invoice draft, LR/Bilty, e-way evidence and e-POD entry shows source/status, notice, issuer/version/expiry and previous versions. Drafts are not issued tax invoices. LR remains missing until an authorized carrier issuer path exists. Simulated/expired/missing/pending/restricted/rejected/cancelled entries do not acquire current download links. Party-supplied e-way evidence/manual review is not government verification. Missing e-POD after buyer-confirmed delivery means generation is pending; Refresh loads its actual later version. Partial delivery does not imply complete proof for other pooled cargo.

## Private download and print

The new `GET /trips/:tripId/consignments/:consignmentId/document-packet/pdf` reuses the existing authenticated manifest and PDF assembly, narrowed before rendering to the exact cargo. The original trip packet endpoint remains available to its authorized callers with its existing filename/50-cargo limit. A Buyer with access to multiple cargo uses the narrow route from each card, avoiding an unintended whole-trip print. The generated cover plus authorized invoice draft/e-POD PDFs contain actual missing/pending notices; no absent official LR/e-way is synthesized.

Manifest links are never navigated directly. Invoice and e-POD routes must equal the constructed path for this order/cargo and document ID, including historical versions. The prepared packet path is constructed from this cargo. Authorized private requests fetch a supported PDF/JPEG/PNG blob with no-store and redirect rejection; a JSON/HTML login/error response cannot become a successful document. A separate click downloads the prepared file or opens its local blob in a browser viewer to print; this avoids an asynchronous popup and never claims the printer accepted a job.

Party e-way download resolves only the authorized consignment/bill endpoint, then accepts its HTTPS signed Storage URL only for canonical VT `aqziacloliklfqxvtzjj.supabase.co/storage/v1/object/sign/…`. It omits session credentials on the Storage request; signed URLs are not put in the DOM, logs or durable state. Unexpected destinations/redirects are rejected.

Object URLs are local transient state, revoked on a new preparation, packet revision change, business/account switch or unmount. A late response after its scope unmounts cannot create a private link. Preparing a replacement first clears the old link, so a403 cannot leave a stale success. Download permission remains enforced by the API even if a manifest was cached earlier. Already downloaded files/printed pages remain the authorized recipient's responsibility.

## Verification boundary

No schema/env/dependency change is required. [Dated evidence](../testing/vendor-documents-2026-12-11.md) separates controlled UI/MSW checks and real canonical pooled-participant/PDF tests from independent browser printing, actual delivery and hosted acceptance. Existing font-backed invoice rendering covers mixed Hindi/English and pagination; a passing generated PDF is not proof of a particular physical printer or device viewer. The unrelated packing-source migration incident may prevent new catalogue/order setup on shared VT; do not alter its ledger. Hosted Vercel verification remains deferred to13December2026.
