# Prayaan infrastructure compatibility and release gate

**12 December superseding cleanup:** [project identifier cleanup](project-identifier-cleanup-2026-12-12.md) removes retired-name compatibility and normalizes historical source under exact checksum lineage. Local private Storage now uses the verified canonical bucket. Earlier compatibility descriptions below are dated history; they do not establish current aliases, deployed resource names or a completed hosted/native cutover.

Implementation: [urgent infrastructure card](https://trello.com/c/1R2jkEPV).
The compatibility implementation and independent release acceptance are tracked separately: [Rohan QA](https://trello.com/c/aNQtIPq3) and [Lakshay's blocked 13 December cutover/retirement gate](https://trello.com/c/9h7BYM2W). Closing local implementation does not close either acceptance gate.
Canonical target only: `vt-staging` / `tester` / `akshaytester5280@gmail.com` /
`aqziacloliklfqxvtzjj`. The project/service identifiers remain VT; this is a
controlled technical-name transition, not a second database.

## Applied on11 December2026

Migration175 creates restricted `prayaan_api`, copies the existing schema/table/
sequence/function/type/default ACLs and all23 column grants exactly, and extends
305 existing runtime policies. It does not grant blanket table UPDATE or inherit
an owner role. Nine invoker-security integrity/Admin triggers that compared
`current_user` to the old role now guard both runtime roles. Leaving those
comparisons unchanged would silently bypass important protections.

The existing physical ledger is moved into `prayaan_meta`; the old name becomes
an invoker-security, automatically updatable compatibility view of those same
rows. No old checksums, sources or timestamps are rewritten. Migrator and seed
runner prefer the new table and acquire the old advisory key followed by the
new key, preventing an older runner from applying concurrently. Mutating migration commands reject Supabase transaction-mode6543 endpoints; use the owner session/direct5432 connection for session locks. Fresh replay
bootstraps the historical ledger before migration175 moves it. Use a fresh
isolated PostgreSQL cluster for replay; role creation fails closed on unexpected
pre-existing global roles. Never edit applied SQL, especially frozen172.

Local runtime now authenticates as `prayaan_api`; the old role/password remain
unchanged for deployed instances. Credentials stay in the ignored API env and
the prior connection is protected separately with current-user Windows DPAPI.
`set-runtime-password` defaults to the new restricted role, validates attributes
before provisioning, and accepts explicit `--role=vt_api` for reviewed
rollback. Pooler URLs retain the canonical project suffix. The CI/disposable
browser database name is now `prayaan_test`; no cloud CI run is claimed.

Realtime uses `public.prayaan_realtime_can_read`, a narrow fixed-search-path
bridge to the existing authorized topic predicate. It accepts old or new signed
user claims, rejects contradictory identities, and keeps private schemas hidden.
New API tokens use issuer `prayaan-api` and both equal user claims during
compatibility. The old bridge remains for rollback; tokens expire after5 minutes.

Migration176 atomically copies the three worker Vault values under new names,
then replaces the old job with exactly one active `prayaan-worker`. It preserves
the endpoint, secret values and `*/2 * * * *` schedule. Old Vault entries remain
for rollback. Setup/detection recognizes either name, refuses a competing
QStash scheduler and updates Supabase Cron in one transaction. A renamed job
does not prove its blocked hosted endpoint successfully runs.

## Private bucket preparation

`prayaan-private` exists and is private. All35 old private objects were copied
at the same paths and independently downloaded/hash-verified:2,261,860 bytes.
A second pass copied0 and verified35. The source bucket/objects and the separate
29-object `fleet-documents` bucket are retained unchanged.

Run `npm run storage:copy-prayaan --workspace=@vt/api` for a read-only inventory,
then `-- --apply` for copy/verification. This command guards the exact canonical
project, rejects public buckets/differing destination bytes, never overwrites or
deletes source data, and detects source inventory/version changes during its
run. A final quiesced pass is still required before switching writers.

The code default is now `prayaan-private`, but the shared local env/template
explicitly retains `STORAGE_BUCKET=vt-private` during this bridge release.
Do not start new-bucket writers while older hosted readers still select the old
bucket. Previously copied objects alone do not make that safe.

## Coordinated13 December release

Vercel currently blocks deployments. Until matching hosted instances are updated,
do not revoke/drop the old runtime role, remove the ledger view/old lock, delete
old Vault entries or remove the old bucket/objects/Realtime bridge.

1. Recover the Vercel account and deploy the reviewed API revision, retaining the
   compatibility env first. Verify the revision and all three app sessions.
2. Update hosted runtime connection to the new restricted role and verify actual
   tenant denial, Admin guards, worker and private Realtime delivery. Never print
   the connection URL, JWT secret or worker credentials in evidence.
3. Quiesce private uploads on all writers and wait for outstanding signed uploads.
   Repeat the copy with source-version stability and matching hashes. Coordinate
   `STORAGE_BUCKET=prayaan-private` across all environments and regenerate the
   encrypted team handoff. Verify existing and new authorized object downloads
   and denied outsider reads before reopening writes.
4. Verify successful worker runs and queue processing, not just cron metadata.
   Check no second scheduler is active and private messages reach only their
   participants. Keep rollback artifacts through the acceptance window.
5. After every old instance/runner and5-minute token has retired, implement a
   separately reviewed forward cleanup. Remove compatibility dependencies before
   dropping the old role; verify no grants/guards/policies still depend on it.
   Bucket deletion requires explicit data-retention review, not a name search.

These release/retirement steps remain pending; they are not represented as Done.
See [local evidence and Rohan QA](../testing/prayaan-infra-2026-12-11.md).
