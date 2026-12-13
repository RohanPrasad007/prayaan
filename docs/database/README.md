# Data and persistence

[Business authorization within transactions](../architecture/transaction-business-authorization.md)
uses the existing actor-scoped runtime client. Related reads and writes share
that transaction; no extra pool checkout or migration is needed.

[Fleet split and consignment progress](../architecture/fleet-split-progress.md) now joins planned/actual stop order, measured cargo by load/leg, proof, receipts, readiness delays and exceptions in Assignment Details. [Local verification and independent QA](../testing/fleet-split-progress-2026-12-13.md) preserve scope/version and hosted/native evidence boundaries. Migration198 is applied to canonical vt-staging and adds a narrow owner-only stop-proof lookup; no environment changes.

[Fleet remaining-stop replanning](../architecture/pooled-route-replanning.md) now supports explicit outstanding-stop order, exact versioned preview/claim, completed/current-stop protection and renewed Fleet review. Passenger-car routing limitations are explicit. [Local verification and independent QA](../testing/pooled-route-replanning-2026-12-13.md) remain separate from hosted/native acceptance. No migration or environment changes.

[Explicit vehicle holds and booking conversion](../architecture/capacity-hold-booking.md) now provide a Fleet-owned 15-minute reservation, expiry/release/current-state recovery and atomic conversion to a vehicle-protected planned trip. Reading an invitation reserves nothing; Driver assignment and payment remain separate. Shared rollout and independent QA are recorded in the linked verification record.

Migration 196 adds immutable `delivery_pin_receipts`, guarded `finalize_delivery_pin` and the revised split-parent trigger for [final receipt by Buyer PIN](../architecture/delivery-pin-final-receipt.md). Runtime receipt writes are not generally granted; historical repair requires super-admin review and explicit exclusions. [Verification/migration status](../testing/delivery-pin-final-receipt-2026-12-13.md) remains authoritative.

Migrations194–195 add Fleet-scoped `pool_match_attempts` and `pool_match_invitations` for incremental [automatic truck qualification](../architecture/pool-match-invitations.md), expiring advisory suggestions and deduplicated notifications. They explicitly restrict runtime privileges and reserve no capacity. Both are applied to canonical vt-staging. [Verification and shared rollout status](../testing/pool-match-invitations-2026-12-13.md) remain separate from hosted activation.

Migration193 ([split-delivery model and guards](../architecture/split-delivery.md)) adds versioned same-Buyer plans/drops, private per-drop handoffs, explicit shortage accounting and allocation FKs on route stops/measurements. It preserves whole measurements, exact conservation, signed history and final Buyer sign-off. Migration193 is applied to the canonical shared database and restricted runtime checks pass; [evidence and independent QA](../testing/split-delivery-2026-12-12.md) remain distinct from hosted activation.

[Shared API runtime cutover](../operations/shared-runtime-cutover.md) now rejects the old runtime login and checks actual restricted-role/document permissions before serving. Local/team configuration is verified; hosted activation and independent Rohan acceptance remain separate.

[Document decision feedback](../architecture/document-decision-feedback.md) adds owner-visible latest review/reason/expiry, separate entity approval and blockers, replacement-safe selection, scoped refresh and Admin preview recovery. Migration 178 is applied; hosted/Rohan acceptance and Driver per-document UI follow-up remain explicit.

Current 11 December [infrastructure bridge](../operations/prayaan-infra-cutover.md): canonical ledger/runtime/worker names use Prayaan; legacy role/view/locks/Vault entries remain for rolling compatibility. Storage copy is verified, but writer cutover and old-resource retirement await the coordinated 13 December hosted release.

Migration174 makes dispatch review notes optional while retaining required
reviewer/time and road provenance. Migration172's exact applied mixed-EOL source
is frozen with `-text`; its SQL/ledger were not replayed or rewritten. [Evidence](../architecture/dispatch-review-confirmation.md).

The [Vendor party e-way client](../architecture/vendor-party-eway.md) reuses existing decisions, bill records and events. Its optimistic decision/upload guards and private participant projections require no new table, migration, role or ledger change. The canonical migration rollout is complete with a documented external-source exception; see [recovery evidence](../operations/migration-rollout-2026-12-11.md).

This area explains the database at three levels:

- [Schema catalogue](schema-catalogue.md): domain grouping and table purpose
- [Migrations, roles, and RLS](migrations-roles-and-rls.md): change and access model
- [API model adapters](../api/model-adapters.md): database-to-client projections

Ordered migrations define tables across `better_auth` and `app`, plus the
migration ledger in `prayaan_meta`. Use `npm run migrate --workspace=@vt/api -- status`
to see the applied count for a specific database.

## Authority

Ordered SQL files in `infra/database/migrations` are the only schema migration
authority. The API migration runner validates filenames and SHA-256 checksums
through `prayaan_meta.schema_migrations`. Drizzle types model selected tables
for safer queries but must not generate or apply schema changes.

## Connection roles

- `DATABASE_URL` is the owner/system connection used for Better Auth, migrations,
  provisioning, and trusted worker operations.
- `RUNTIME_DATABASE_URL` authenticates as `prayaan_api` and is mandatory in
  production for ordinary request-path queries.
- Authenticated work sets `app.actor_user_id` within the same transaction used
  for RLS-protected queries.

## Schema domains

The database covers identity linkage, businesses and memberships, catalogue and
listings, inventory ledgers, carts and orders, RFQs and offers, consignments,
fleet assets and compliance, transport requests and assignments, trip execution,
location, evidence, trip incidents, buyer/seller order disputes, notifications/outbox, subscriptions, integration
jobs, and audit/history state.

For field-level client projections, see the vendor and fleet data-model guides
under [applications](../apps/README.md) and the [model adapters](../api/model-adapters.md).

## Migration procedure

1. Add a new ordered migration; never modify an applied one.
2. Run the migration against a fresh isolated PostgreSQL/PostGIS database.
3. Run the database integration suite as the restricted runtime role.
4. Run the disposable replay rehearsal before release-sensitive changes.
5. Review backup, restore, compatibility, and rollback implications.
6. Apply from a trusted operator environment before deploying dependent code.

See [release rehearsal](../operations/release-rehearsal.md) and
[API testing](../testing/api.md).

## Branch migration head

Canonical schema is applied through `20261211017700`. Migration 177 enforces the approved Admin role roster, preserves disabled-grant evidence and adds internal-only case states; see [remediation](../operations/admin-remediation-2026-12-11.md). Migrations 172–176 add reviewed entity decisions, dispatch confirmation and the Prayaan compatibility bridge; see [infrastructure evidence and release gates](../operations/prayaan-infra-cutover.md). The external `20261211016700` record retains its original checksum/source/timestamp under a verified project/column/FK exception, explicitly reported as source unavailable. [Rollout and recovery](../operations/migration-rollout-2026-12-11.md) records all five applied files; normal status has no pending migration.
