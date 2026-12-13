# VT shared migration rollout — 11 December 2026

**Latest applied: 182.** `20261211018100_rfq_pickup_gate.sql` adds nullable object `app.rfq_bids.origin_location`. Rehearsed inside a rolled-back transaction, then applied by the guarded runner to the canonical target below. Migration 182 adds participant-only `app.rfq_bid_pickup_is_current(uuid)`: the awarded buyer can validate the accepted pickup version while seller gate-library RLS stays private. Both were rehearsed and applied. No historical bid/location/booking rewrite. Matching API/Vendor code resolves confirmed participant gates transactionally and rechecks the saved pickup version at RFQ conversion. [Workflow](../architecture/vendor-operational-gates.md), [rollback-only checks](../testing/vendor-operational-gates-2026-12-11.md).

**Earlier rollout stage: 180.** Migrations 179/180 add `app.entity_review_feedback(text,uuid)` with actor entitlement checks and restricted runtime execute. It returns current status/reason without staff identities/history; 180 corrects the audit target comparison to text. Applied 179 is preserved unchanged. No existing business decisions or audit facts were rewritten. [Contract](../architecture/unified-review-workspace.md) and [rollback/readback evidence](../testing/unified-review-workspace-2026-12-11.md). The historical entries below describe their individual rollout stages.

Update: migration 178 is also applied: a restricted owner-facing document-review projection, with no existing record/decision rewrite. [Contract and privacy boundary](../architecture/document-decision-feedback.md), [rollback/runtime evidence](../testing/document-decision-feedback-2026-12-11.md).

Canonical target only: `vt-staging`, project `aqziacloliklfqxvtzjj`, organization `tester`, account `akshaytester5280@gmail.com`. Lakshay requested applying all migrations, then completing the actual-loaded unloading implementation card. The scheduler remains deleted; this is a directly requested operation.

## Applied schema

Later on11December, Admin verification migrations172/173 and dispatch review
migration174 were also applied through the guarded workflow. Migration172's
exact applied mixed-EOL source was recovered by matching its original SHA-256
and frozen with a path-specific `-text` attribute. SQL statements and ledger
values were not changed; the old migration was never replayed. Normal preflight
now validates through174. [Dispatch constraints and recovery evidence](../architecture/dispatch-review-confirmation.md).

The following previously pending SQL files were rehearsed together inside a transaction, rolled back, then applied with the target guard and migration advisory lock:

| Migration                                                    | Result                                        |
| ------------------------------------------------------------ | --------------------------------------------- |
| `20261210016700_canonical_fleet_corridors.sql`               | Applied with the reviewed earlier-gap command |
| `20261211016800_listing_packing_profiles.sql`                | Applied by normal runner                      |
| `20261211016900_upfront_order_advance_schedule.sql`          | Applied by normal runner                      |
| `20261211017000_delivery_receipt_actual_loaded_baseline.sql` | Applied by normal runner                      |
| `20261211017100_offer_proposer_withdrawal.sql`               | Applied by normal runner                      |

Normal migration status now exits0 with no pending canonical migration or unapproved history issue. It explicitly prints `REVIEWED_EXTERNAL_SOURCE_UNAVAILABLE`; that warning must remain visible. Original ledger rows, filenames, checksums, source values and applied timestamps were compared with the before snapshot and are unchanged. No historical SQL was replayed, checksum substituted, row deleted or adoption fabricated.

## Reviewed external-history exception

The already-applied `20261211016700_listing_default_packing_profile.sql` is still missing its original source bytes. Its recorded SHA-256 remains `a8273135cf925aff6fa73eec9ba14162afc6211508cd929eb08b32158554fb9b`. PostgreSQL statement statistics independently recorded the column-add DDL. Live catalog checks confirm a nullable UUID `app.product_lots.default_packing_profile_id` with no default and a validated foreign key to `app.seller_packing_profiles(id)` using the original no-action behavior. This verifies the observed effect; it does **not** reconstruct or prove the complete original SQL file.

`apps/api/src/migration-reviewed-recovery.ts` records this narrowly reviewed exception, pinned to that exact project/ledger version/filename/checksum/source and checked against live schema. Different rows, hashes, targets or effects still fail. If the original file is later restored, ordinary source/checksum verification takes precedence. Fresh databases without this legacy row are unchanged and receive no fabricated history entry.

`reconcile-reviewed` permits only the earlier canonical corridor migration with its exact normalized source checksum `abb1764df52581404a639c2ec1b6098253eb5b6d4b821db6d50c277454800da7`. It does not enable arbitrary out-of-order application. The normal apply command continues rejecting other gaps/mismatches. Each actual new migration is committed with its own real checksum under the existing advisory lock; DDL uses bounded lock/statement timeouts. Re-running reconciliation after the gap is filled does not replay it.

```sh
npm run migrate --workspace=@vt/api -- status
# Historical one-time earlier-gap reconciliation, not routine QA bootstrap:
npm run migrate --workspace=@vt/api -- reconcile-reviewed
npm run migrate --workspace=@vt/api -- apply
```

A local pre-change ledger/function metadata snapshot was saved outside Git. This is an audit snapshot, not a full data backup or automatic rollback plan. The original source-provenance limitation remains documented rather than relabeled as checksum recovery.

## Verification and release boundaries

Ten migration-history/recovery cases verify exact matching, spoof/other target denial, changed checksums/filenames/source, wrong gaps, changed live effects and unchanged fresh-database behavior. API unit suite passed326 tests across59 files; API typecheck/build passed. Live catalog verification confirmed the packing view, advance-schedule column, runtime receipt-function execute privilege and retained-pickup readiness condition.

The actual-loaded HTTP/Postgres/RLS regression passed against **installed migration170**, using `VT_TEST_INSTALLED_MIGRATIONS=1`: the test does not replace the receipt helper in this mode. Synthetic fixtures and temporary test-role grants still roll back. It proves ordered20/loaded10/unloaded10 can prepare delivery and issue/verify receiver code while retaining the pickup report; unloading8, missing/reviewed unload, wrong Driver and unrelated account remain denied. Final Buyer sign-off is still separate. The default test mode remains a rollback-only function rehearsal for explicit pre-rollout testing.

Matching local API/Fleet/Vendor revisions are required. Migration167 changes corridor conflict/index semantics; older API upserts are incompatible. This operation deploys the database, not an older hosted artifact. Vercel deployment and hosted acceptance remain deferred until13December2026. Real media/OTP transport, installed Android and independent Rohan QA are not claimed completed. The original unloading implementation can be closed at Lakshay's request while its separate QA remains in Review.

The installed-schema listing/checkout regression also passed (1 test): standard, negotiated offer and RFQ booking, packing and advance schedules use the installed migration 168/169 schema. Synthetic fixtures roll back; no real payment or hosted acceptance is implied.

## Admin entity verification — migrations 172/173

Applied `20261211017200_admin_entity_verification.sql` and `20261211017300_entity_identity_verification_revision.sql` to canonical VT. Entity revisions, staff update RLS, runtime self-approval denial, document/identity invalidation, Vehicle REJECTED and explicit entity approval in manual readiness are described in [the architecture](../architecture/admin-entity-verification.md). See [connected/browser/device acceptance evidence](../testing/admin-entity-verification-2026-12-11.md). No env, dependency, roster or bulk legacy-record rewrite. Deploy matching API/Admin/Fleet/Driver revisions; hosted acceptance remains deferred to 13 December.
