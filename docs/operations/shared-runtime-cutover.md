# Shared API runtime cutover

Vendor operational gate rollout also requires migration 182 and runtime EXECUTE
on `app.rfq_bid_pickup_is_current(uuid)`, now checked by startup preflight. This
validates an awarded pickup without exposing another business's saved library.
See [the gate contract](../architecture/vendor-operational-gates.md).

The unified KYC workspace additionally requires migrations 179/180 and runtime EXECUTE on `app.entity_review_feedback(text,uuid)`. Startup preflight checks this alongside migration 178's document projection. Apply through the guarded owner migration workflow; no new env key or runtime identity is introduced. [Workflow and privacy boundary](../architecture/unified-review-workspace.md).

Implementation: [runtime incident](https://trello.com/c/FDp6Thqp). This release requires
`prayaan_api` for ordinary Admin, Fleet, Vendor and Driver requests. There is one
shared actor-scoped pool, not separate per-app database logins.

## Configuration and readiness

Use only `vt-staging` / `tester` / `akshaytester5280@gmail.com` /
`aqziacloliklfqxvtzjj`. Keep `DATABASE_URL` as the owner session/direct connection
for migrations, Better Auth and system jobs. `RUNTIME_DATABASE_URL` must select
`prayaan_api` (pooler username `prayaan_api.aqziacloliklfqxvtzjj`, transaction port
6543 on Vercel). Do not grant the missing document function to the retired runtime
role or use the owner connection for ordinary requests.

Run `npm run runtime:check --workspace=@vt/api` after migrations and before restart.
It uses the actual runtime credentials, checks `current_user`, rejects elevated
role attributes and Better Auth schema access, and requires app schema usage and
`app.document_review_state(text,uuid)` EXECUTE. This is an incident-specific
permission sentinel, not a complete schema or effective-privilege audit.

Direct startup verifies before listening. Non-test HTTP entrypoints, including
serverless imports, gate handlers on the same cold-process check. Concurrent
requests share one probe; a failed warm-process check returns sanitized 503
`RUNTIME_NOT_READY` with Retry-After 30 and retries after that backoff. Successful
checks are cached for the process lifetime; permission/schema changes require a
restart. Health reports 503 too while this gate is unavailable. Runtime failures
never fall back to the owner. Config rejects the old login before serving traffic.

Use `set-runtime-password` only when a credential really needs provisioning; its
explicit old-role rollback option remains for the separate retirement plan. A
successful current credential must not be rotated solely to rename the connection.
No applied migration SQL, checksum or business record is changed by this release.

## Local and team rollout

The local env already selected the new role when implementation began; the stale
incident audit was rechecked instead of overwriting it. Actual login and private
function permission passed. A fresh API process passed readiness and `/health`.
All consumers of that local shared API use this pool. No stale listener occupied
port 4000 before this process started. Existing teammates' running processes have
not been inspected; they must replace their env and restart.

The current AES-256 archive is `output/vt-full-local-env-handoff-2026-12-11-r2.zip` beside
the repo, with 91 template variables across all five apps, verified by decrypting
and comparing every member. Its password is protected in a separate current-user
Windows DPAPI file. The generator now refuses an old-role runtime URL. Keep both
secrets and extracted files out of Git and task descriptions. Preserve the current
shared bucket setting until the coordinated Storage writer cutover.

## Hosted release and rollback

Hosted deployment and authenticated/native acceptance remain under the
[13 December release gate](https://trello.com/c/9h7BYM2W), with Rohan QA separate
from implementation. No Vercel redeploy or hosted secret change is claimed here.
Before deploying this version, set the hosted runtime to the approved new-role
credential, run the preflight, restart, and verify real staff/tenant journeys.
Never assume a successful local connection proves the deployed connection.

Retain existing old-role policies, historical ledger, compatibility guards, bucket
and Vault until the [infrastructure cutover](prayaan-infra-cutover.md) and
[baseline retirement](https://trello.com/c/PFrAL8XF) are coordinated. This version
cannot serve with the old runtime. If a coordinated rollback needs it, restore the
previous application version and its protected env together; do not loosen this
release's permission checks. Reconcile offline work before retiring old clients.

See [verification evidence](../testing/shared-runtime-cutover-2026-12-11.md).
