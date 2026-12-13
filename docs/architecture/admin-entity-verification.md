# Admin-only Driver and Vehicle verification

[Queue navigation update —12December](admin-review-queue-navigation.md): newest registered/submitted first, cross-page search, current-document shortcuts and preserved queue context extend the same independent review and final approval rules.

**Admin remediation — 11 December:** [the remediation report](../operations/admin-remediation-2026-12-11.md) supersedes the earlier warning. Migration 177 preserves and disables the five extra grants and enforces the four-email/role invariant. The website now has session-safe recovery, exact uncertain retries, a Review Desk, linked records and bounded operations. Four active roster entries does not imply four enrolled verified identities: normal staff OTP and hosted acceptance remain independent.

Implemented for [the Admin/API card](https://trello.com/c/iaARPzX8). Individual document review and entity approval are separate actions. The API requires an active, verified platform roster member; the approved policy is four people with Lakshay alone as Super Admin, subject to the access caveat above. Fleet business ownership and Driver enrollment grant no approval authority.

## Operator workflow

1. Driver uploads private Aadhaar-front and driving-licence images, completes the uploads and submits both with consent. Fleet uploads and completes RC, fitness, insurance and PUC documents. National permit and Aadhaar back remain optional for this general review flow.
2. Admin opens **Review Desk → Driver KYC and vehicle reviews**, selects the Driver/vehicle and reviews each current document in the same workspace, recording actual checks, reason and expiry. Existing self-review, missing-uploader, private-preview and suspected-forgery safeguards remain.
3. The workspace refreshes current requirements after each saved review while preserving unrelated drafts. The same independent Admin can review and finally approve. Document completion alone says Awaiting Admin approval; exact blockers and the explicit final action stay on this page. Metadata/history and legacy document deep links remain available. See [the current workspace](unified-review-workspace.md).
4. Approve or reject with a 5–1000 character reason and explicit confirmation. Approval requires every latest required submission to have a current `MANUALLY_REVIEWED` decision, an independent decision-maker, and the actual private object with matching type/size. Driver enrollment/submission and active business/subject checks also apply. Rejection can record missing evidence but still cannot review the Admin's own submission.
5. The API atomically checks the loaded revision, locks the entity, saves `drivers.kyc_status=APPROVED` or `vehicles.verification_status=VERIFIED` (or `REJECTED`), increments its revision, and inserts `ENTITY_VERIFICATION_APPROVE`/`ENTITY_VERIFICATION_REJECT` in `app.platform_audit`. Approval is a VT human decision, never government or issuer authentication.

## API and concurrency

| Method/path under `/api/v1`              | Contract                                                                                                               |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `GET /platform/verifications`            | Staff-only pending entity queue; optional `kind=DRIVER                                                                 | VEHICLE`, `limit`1–50 (default 25),`offset`0–10000;`data`and`nextOffset`; no private object paths.             |
| `GET /platform/verifications/:kind/:id`  | Staff-only current subject, revision, document states and blockers; `canApprove` is advisory until the write rechecks. |
| `POST /platform/verifications/:kind/:id` | UUID `Idempotency-Key`; strict `{decision:"APPROVE"                                                                    | "REJECT", reason, expectedRevision}`; returns status, new revision, audit ID and `officialVerification:false`. |

Assignment, reassignment, pooling and static fit require both explicit entity approval and current document readiness; a stored VERIFIED status alone cannot bypass expired reviews. Stale/concurrent decisions return `409`; missing or changed stored evidence cannot be approved. Evidence writes update the parent revision in the same transaction, serializing with decisions. New/replaced evidence resets approval; a negative manual review rejects the entity. Changing Driver name, phone, enrollment or ownership requires resubmission; changing vehicle registration/ownership resets verification. Another Admin must inspect the current subject before a new decision.

The browser never adds an optimistic approval. Reads abort on navigation; failed/current-scope reads hide prior evidence. A synchronous lock prevents duplicate clicks. An uncertain response retains the exact request/key; retry records persist only hashes, opaque keys and the revision, never reasons, images or signed URLs. After reload, re-enter the exact decision/reason to recover the original result. A definitive authorization/domain conflict clears that attempt and reloads authoritative state. Browser storage failure prevents sending an unsafe request.

## Retired authority and rollout

The following authenticated compatibility endpoints always return `410 ADMIN_VERIFICATION_REQUIRED`, regardless of simulation flags:

- `POST /vehicles/:vehicleId/demo-verification`
- `POST /drivers/:driverId/demo-kyc`
- `POST /driver/demo-kyc-approve`
- `PATCH /documents/:documentId/verification`

Fleet has no approval buttons or working approval adapter. Driver has no timed approval, skip button or self-approval request. `SUBMITTED` and legacy `DEMO` do not unlock Driver access; pending screens say **Pending Admin Verification**. `GET /verification-mode` now reports strict Admin review and its nonofficial boundary. Existing flags do not grant entity verification authority; unrelated payment/subscription/e-way simulations retain their own contracts.

Migrations `20261211017200_admin_entity_verification.sql` and `20261211017300_entity_identity_verification_revision.sql` are applied to **vt-staging / tester / akshaytester5280@gmail.com / aqziacloliklfqxvtzjj**. They add revisions, staff update RLS, runtime self-approval guards, invalidation triggers, Vehicle `REJECTED`, and explicit entity approval in current manual-readiness helpers. No roster, existing evidence, payment or legacy approval record is bulk rewritten. Existing demo records must pass the Admin workflow; missing submitter metadata requires resubmission. Private buckets, env variables and dependencies are unchanged. Deploy matching API/Admin/Fleet/Driver revisions together; old clients cannot self-approve. `EWAY_GATE_ENABLED` remains the separate existing release switch, not a new workaround.

The long journey smoke now requires an existing independent Admin session via `--admin-cookie-file <private local cookie-header file>` and checks `/platform/me` before creating fixtures. It reviews controlled synthetic evidence and approves through the real Admin APIs; it cannot grant itself staff authority. The cookie must not enter chat, Git, reports or command arguments. See [verification and independent acceptance](../testing/admin-entity-verification-2026-12-11.md).
