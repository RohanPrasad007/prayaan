# Driver client data model

[Android identity migration and rollback](../../operations/android-identity-migration.md) now defines the current package/EAS/storage/QR boundaries, safe old-outbox reconciliation and a read-only installed-version collector. Storage migration/logout races and credential-copy failure paths are covered by controlled tests. Independent installed-build, deep-link and FCM acceptance remains with Rohan; no physical-device cutover is claimed.

[Profile-confirmed readiness](../../architecture/profile-confirmed-readiness.md) labels Seller allowances separately from Driver scale evidence. Profile LOAD assessments use `PROFILE_ALLOWANCE` / `NO_BASELINE`; UNLOAD compares actual loaded kilograms.

Client interfaces in `apps/driver/src/models` and
`src/repositories/interfaces` are projections, not a second SQL schema.
`src/repositories/index.ts` binds API repositories at runtime, a SQLite sync
repository, and an API Help repository with a local retry-draft component.
The presence of exported mock/local classes does not select a runtime demo mode.

| Model/boundary       | Meaning                                                                                                              |
| -------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Auth state           | Restored session, Driver profile, KYC case, resolution/loading/error state and account-generation isolation          |
| Trip/shipment        | Assigned cargo, current stop, acknowledgement, lifecycle, contacts and independent consignment state                 |
| `PoolExecution`      | Route version, next/completed stops, per-order proof, `receiptReady` and `receiptVerifiedAt`                         |
| `QuantityRecord`     | Actual counts in their own units, cargo kg, packages, assessment and confirmed/local state                           |
| Correction metadata  | Saved event ID, expected revision and reason; returned revision/reason after confirmed online save                   |
| Evidence/location    | Private upload/evidence IDs and telemetry with actual capture time/accuracy; local GPS is not uploaded matching data |
| Sync                 | Persistent Driver-scoped supported intents, stable keys, replay outcomes and visible conflicts                       |
| Help/incident/SOS    | API-confirmed intake/alert state; local drafts do not prove submission, dispatch or recipient acknowledgement        |
| Trip document packet | Authorized server packet and scoped offline cache; no official issuance inferred from a stored file                  |

An absent profile is not pending KYC. A pending delivery status is not proof its
receipt remains unverified. Exact weight is not proof all items match. Saved
measurements lock; audited delivery corrections retain original records and do
not alter pickup/order terms. The [workflow](../../domain/pooled-freight.md),
[API integration](api-integration.md), [schema](../../database/schema-catalogue.md)
and [contract](../../api/openapi.yaml) define the corresponding authority.
