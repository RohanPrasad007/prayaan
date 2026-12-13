# Migrations, roles, and row-level security

[Explicit vehicle holds and booking conversion](../architecture/capacity-hold-booking.md) now provide a Fleet-owned 15-minute reservation, expiry/release/current-state recovery and atomic conversion to a vehicle-protected planned trip. Reading an invitation reserves nothing; Driver assignment and payment remain separate. Shared rollout and independent QA are recorded in the linked verification record.

Migration 196 adds immutable `delivery_pin_receipts`, guarded `finalize_delivery_pin` and the revised split-parent trigger for [final receipt by Buyer PIN](../architecture/delivery-pin-final-receipt.md). Runtime receipt writes are not generally granted; historical repair requires super-admin review and explicit exclusions. [Verification/migration status](../testing/delivery-pin-final-receipt-2026-12-13.md) remains authoritative.

Migrations194–195 add Fleet-scoped `pool_match_attempts` and `pool_match_invitations` for incremental [automatic truck qualification](../architecture/pool-match-invitations.md), expiring advisory suggestions and deduplicated notifications. They explicitly restrict runtime privileges and reserve no capacity. Both are applied to canonical vt-staging. [Verification and shared rollout status](../testing/pool-match-invitations-2026-12-13.md) remain separate from hosted activation.

Migration193 ([split-delivery model and guards](../architecture/split-delivery.md)) adds versioned same-Buyer plans/drops, private per-drop handoffs, explicit shortage accounting and allocation FKs on route stops/measurements. It preserves whole measurements, exact conservation, signed history and final Buyer sign-off. Migration193 is applied to the canonical shared database and restricted runtime checks pass; [evidence and independent QA](../testing/split-delivery-2026-12-12.md) remain distinct from hosted activation.

Migration 20261212018700 adds a minimal actor-authorized order-assignment display function, executable only by current runtime role `prayaan_api`. It leaves private Driver/vehicle RLS intact and exposes no phone. Apply before the paired API/Vendor release; see [policy](../architecture/order-assignment-visibility.md).

**12 December superseding cleanup:** [project identifier cleanup](../operations/project-identifier-cleanup-2026-12-12.md) removes retired-name compatibility and normalizes historical source under exact checksum lineage. Local private Storage now uses the verified canonical bucket. Earlier compatibility descriptions below are dated history; they do not establish current aliases, deployed resource names or a completed hosted/native cutover.

[Profile-confirmed cargo readiness](../architecture/profile-confirmed-readiness.md) derives saved physical totals after explicit Seller confirmation, with shipment-only edits, atomic assigned-capacity checks and separate Driver measurement provenance. Legacy measured readiness remains available; physical packages have no invented legacy-equivalent conversion. Migrations183–185 are applied; independent Rohan/hosted acceptance remains separate.

[Document decision feedback](../architecture/document-decision-feedback.md) adds owner-visible latest review/reason/expiry, separate entity approval and blockers, replacement-safe selection, scoped refresh and Admin preview recovery. Migration 178 is applied; hosted/Rohan acceptance and Driver per-document UI follow-up remain explicit.

Current11 December [infrastructure bridge](../operations/prayaan-infra-cutover.md): canonical ledger/runtime/worker names use Prayaan; legacy role/view/locks/Vault entries remain for rolling compatibility. Storage copy is verified, but writer cutover and old-resource retirement await the coordinated13 December hosted release.

Applied migration `20261211017100_offer_proposer_withdrawal.sql` aligns unaccepted DRAFT/OPEN/COUNTERED withdrawal with the current proposing business, preserving other guards and granting no membership. [Shared rollout and recovery exception](../operations/migration-rollout-2026-12-11.md). [Contract](../api/negotiated-products-handoff.md).

## Migration authority

Migration174 is applied and makes dispatch road/cargo notes optional while
preserving reviewer/time and provenance constraints. [Change and exact172 source recovery](../architecture/dispatch-review-confirmation.md).

Files in `infra/database/migrations` are ordered by numeric timestamp prefix.
The API migration runner calculates a SHA-256 checksum and records version,
filename, checksum, and source in `prayaan_meta.schema_migrations`.

Supported operator modes include applying new files, checking status, and
adopting already-applied historical migrations only after their markers and
expected schema are verified. Never change an applied migration to make a test
pass; add a forward migration.

## Fleet corridor migration 167

**Applied to the canonical shared target on11December.** Matching hosted API/client
deployment remains coordinated for13December; older city-pair upserts are incompatible.

`20261210016700_canonical_fleet_corridors.sql` adds versioned saved-base snapshots, same-business/version composite foreign keys, partial unique indexes for legacy city pairs versus canonical directed gate pairs, and runtime UPDATE grants. It preserves existing member/capability RLS and prevents spatial coverage from falling back to all same-city loads. It never fills unknown historical coordinates or promotes a legacy corridor to confirmed. Read [the rollout](../architecture/fleet-operating-corridors.md) before applying; deploy matching API/client contracts together.

## Safe change procedure

1. Model backward/forward compatibility and rollback/recovery.
2. Add the next ordered SQL migration.
3. Include constraints, indexes, RLS policies, and grants in the same reviewed change.
4. Replay from zero on a fresh isolated PostgreSQL/PostGIS database.
5. Provision the restricted runtime role.
6. Run DB integration and direct isolation/abuse tests.
7. Deploy compatible application code and apply migration in the planned order.
8. Verify readiness, critical queries, worker behavior, and migration ledger.

Destructive column/table removal requires an expand-migrate-contract rollout,
not a single release.

## Roles

### Owner/system connection

`DATABASE_URL` can manage Better Auth and application schema and is used only by
trusted auth/system work, migrations, and provisioning. It is not the ordinary
request-path connection.

### Runtime connection

`RUNTIME_DATABASE_URL` authenticates as `prayaan_api` (or the corresponding
pooler-qualified user). The role does not own tables, does not bypass RLS, and
does not access Better Auth tables. Production startup requires this role.

## Actor-scoped transactions

Authenticated request work must use the same transaction for:

1. setting `app.actor_user_id` transaction-locally;
2. every protected query/mutation; and
3. committing or rolling back the complete business operation.

Setting actor context on one pooled connection and querying on another defeats
the security model and is forbidden.

## RLS policy model

Policies are task-specific rather than a universal tenant filter. Depending on
the table, visibility may require business membership, a capability, seller or
buyer ownership, fleet ownership, assigned-driver identity, trip participation,
or operator-only access. Tables with no legitimate runtime access receive no
runtime grants.

Route checks provide clear errors and domain semantics; RLS is defense in depth.
Tests must prove both intended access and denial from an unrelated actor.

## Pooling

Serverless request traffic uses a transaction-compatible pooler endpoint for the
runtime role. Better Auth/system behavior may require a session-capable endpoint.
Pool sizes are bounded per instance, and transaction-local actor state must
never leak across checkouts.

## Recovery and replay

Use `npm run migrate:replay` only with `REPLAY_DATABASE_URL` pointing to a fresh,
disposable database distinct from development and production. Release rehearsal
must cover backup/restore assumptions separately; a successful migration replay
does not prove production recovery.

## Current correction and receipt invariants

Delivery correction snapshots precede the revision update in the same transaction.
Only the assigned Driver can correct the current UNLOAD before handover
preparation; pickup and commercial rows stay unchanged. Migration 158 restricts
child item/assessment changes to that audited transaction and prevents Driver
correction rights from becoming Fleet variance-resolution rights.

Migration 159 supplies an authorized boolean readiness function with a fixed
search path and runtime-only execute grant. Buyer receipt checks do not widen
private evidence/media RLS. Both issuance and consumption use it under the trip
lock; pending status alone cannot authorize receipt. Apply migrations before
deploying dependent API code; do not replay or edit old migrations on shared data.

Migrations 160–161 pin the search paths of the load-event resolution trigger
and its measurement helpers. Replacing a PostgreSQL function can clear an
earlier function setting; the connected RLS test checks all five sensitive
functions after migration.
