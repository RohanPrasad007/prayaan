# Independent manual document review handoff

See [current decision feedback contract](../architecture/document-decision-feedback.md) for migration 178, `reviewState` fields, owner/staff privacy boundaries, current-vs-historical selection and refresh/preview recovery.

**Scope:** The VT platform team reviews submitted driver identity/licence images and Fleet vehicle evidence. A human decision records what was inspected. It does not establish issuer or government authenticity. The original private object remains in Storage; public responses never contain its path or a permanent URL.

## Intake and review

The internal Admin client now exposes **Document Review** at `/document-reviews`
and a resource-specific detail page. Both active Admin and Super Admin roles
use the existing endpoints below. [Client workflow](../architecture/admin-document-reviews.md)
covers private previews, reasons/expiry, independent decisions, idempotent
unknown-result recovery. [Entity verification](../architecture/admin-entity-verification.md) adds a separate final Admin approval step and applied migrations 172/173; no new env is required.

1. The activated driver uploads Aadhaar front and driving licence images with the existing private KYC upload intent, completes each upload, and submits both with consent. This intake works in strict verification mode. `SUBMITTED` is an intake state, not approval. Self-approved `DEMO` routes are retired with 410; only explicit independent Admin entity approval unlocks Driver access.
2. A Fleet member uploads each vehicle certificate or policy with a private upload intent and completes the upload. The uploader's account ID is captured on new records. Existing records without that identity must be resubmitted for independent manual review.
3. A verified, active platform admin opens `GET /api/v1/platform/document-review-queue`, then `GET /api/v1/platform/document-reviews/{kind}/{id}`. The latter gives a five-minute signed read URL only for a completed object. The admin records the checks, reason, decision, and passing-review expiry with `POST` and a unique `Idempotency-Key`. A submitter cannot review their own item.
4. `SUSPECTED_FORGERY` is a distinct decision visible to the entitled owner through the restricted projection; staff checks and reviewer identity stay private. It blocks eligibility. Another admin must record the resolving decision. Staff history and platform audit entries remain append-only; a new submission or decision never erases the older record.

## Eligibility and gate

- The server recomputes readiness from the **latest submitted** Aadhaar-front and driving-licence assets and the **latest** RC, fitness, insurance and PUC documents. Every required item needs a current `MANUALLY_REVIEWED` decision; a later rejection, suspected forgery, expiry or replacement returns readiness to false. A review cannot outlive a vehicle document's declared expiry.
- The Admin must separately approve the entity after document review. Dynamic manual-readiness functions require Driver `APPROVED` or Vehicle `VERIFIED` plus all current reviews. Driver access accepts only explicit `APPROVED`, never `SUBMITTED`/`DEMO`. The dashboard exposes `manualReviewReady`; `SUBMITTED` remains intake only. Fleet business members can read `GET /api/v1/drivers/:driverId` and `/vehicles/:vehicleId` for current `manualReviewReady`, `manualReviewCheckedAt` and safe `manualReviewBlockers`. A false result means the operator should submit current required documents and obtain independent review; staff checks/reviewer history and private object paths remain excluded from the readiness summary. The document read projection separately exposes the latest owner-visible decision and reason. The response is `private, no-store` and cross-business IDs are denied. Legacy `APPROVED`/`VERIFIED` or simulated `DEMO` states remain distinct from independent manual readiness.
- When `EWAY_GATE_ENABLED=true`, seller pickup-code issuance, driver code verification and trip departure require both the e-way rule and current driver/vehicle manual evidence. The flag remains **false** until the Vendor, Fleet and Android clients show these states and the team completes controlled device acceptance. Existing trips are not silently made compliant by uploading a document.
- The API never displays `GOVERNMENT_VERIFIED` for these decisions. A suspected forgery should be escalated through the platform team's private review process; do not share the image or allegation in customer chat.

## Operations

- Migration `20261207013450_manual_document_reviews.sql` is applied to the guarded `vt-staging` database. The private evidence buckets are `STORAGE_BUCKET` for driver images and `FLEET_DOCUMENT_BUCKET` for vehicle documents. Keep both private. Treat signed URLs as short-lived credentials and do not log them.
- The connected database test proves the fail-closed rule and latest suspected-forgery decision. The authenticated HTTP test covers staff-only queue/detail access, private signed download, self-review rejection, idempotent replay and independent resolution. Neither test establishes document authenticity.
- The [endpoint reference](endpoint-reference.md), [OpenAPI contract](openapi.yaml) and [ADR 0010](../decisions/0010-official-document-and-eway-path.md) define the API and product boundary.

## Fleet dispatch display and acceptance

The Fleet assignment detail reads current driver/vehicle detail projections for the selected trip. It displays the independent readiness result and the server's `manualReviewCheckedAt`, separately from legacy `APPROVED`/`VERIFIED`, simulated `DEMO`, and consignment e-way evidence. A required review links to that Fleet's driver/vehicle document page with resubmission and platform-review guidance. Unknown blocker values are not rendered as raw text or used to claim a reason such as suspected forgery.

Each refresh bypasses browser caching, validates resource and Fleet IDs, and re-reads the trip after collecting evidence. A changed assignment/consignment set rejects the snapshot. Review checks older than 60 seconds are labelled out of date; missing, malformed or contradictory fields do not imply approval. Refreshing or failed requests hide prior approval. This is advisory evidence at a recorded time, not a departure authorization: only the server enforces the current gate.

Controlled acceptance on matching API/Fleet revisions:

1. Open an assigned synthetic trip with two consignments. Confirm both e-way states and the exact selected vehicle/driver, separate server check times, and no claim of issuer/government verification.
2. Independently approve current documents. Refresh and confirm both reviewed results. Replace/reject/expire a required document; refresh and confirm the respective review-required guidance, with no prior approval retained. Expose only the owner-visible latest decision/reason through `reviewState`; do not expose staff checks, reviewer identity or image paths.
3. Reassign to a different authorized driver/vehicle. Refresh and confirm only the new IDs are requested. Change the assignment while the reads are in flight; no old snapshot may be shown as current. With only a planned vehicle, Driver must say not assigned.
4. Deny or disconnect a detail request, then retry. Old approval must disappear on refresh/failure; successful retry restores only the returned current state. Let a check age without a response and confirm it becomes out of date.
5. Change the signed-in account/workspace while reads are pending. Confirm no prior Fleet names, evidence or approvals appear. Another Fleet's resource IDs must be denied by the API.
6. Verify e-way expiry, cancellation and vehicle mismatch remain separate blockers. Run the server-controlled departure attempt only on the synthetic fixture under the intended gate configuration. Local UI tests do not prove the hosted departure journey.
