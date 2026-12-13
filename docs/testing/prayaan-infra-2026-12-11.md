# Infrastructure compatibility evidence —11 December2026

See [cutover contract and remaining release gate](../operations/prayaan-infra-cutover.md).

## Connected, controlled checks

The bridge was first executed in a transaction and rolled back on the canonical
project. The test compares effective table and column privileges for both roles,
denies Better Auth schema access, checks both-role policy coverage, proves
self-verification denial and identity-change invalidation for each role, and
denies another tenant. Synthetic fixtures roll back completely. Old/new/equal
Realtime claims authorize only the controlled participant; conflicting identities,
an outsider and missing identities are rejected.

After migration175, actual new-role login was verified and the local runtime URL
was updated without printing credentials. Three installed-schema connected tests
passed: the new bridge case, existing entity guard case and listing-packing
HTTP/RLS case. The first packing command omitted its installed-schema switch and
hit an already-existing constraint; that transaction rolled back. Re-running with
`VT_TEST_INSTALLED_MIGRATIONS=1` passed; no SQL or checksum was edited to bypass it.

Migration176's worker/Vault change was separately tested and rolled back before
application. It preserves schedule/active state and compares secret equality
inside SQL without returning values. Normal guarded migration apply/status then
recorded175/176. Live verification found177 ledger records, no canonical/legacy
ledger differences, one active renamed worker, and both guarded runtime roles.
Historical172 remains byte-frozen and validates normally.

Storage copy verified35 private objects /2,261,860 bytes by SHA256 against the
retained source. Repeat verified35 with0 copies; source-version inventory checks
guard concurrent changes. Both buckets remain private; fleet-documents is not
moved. These are copy checks, not the final switch of all hosted writers.

The API unit/build/type/env/docs/secret checks and exact PR revisions are recorded
with the merge. No cloud CI/fresh-cluster replay is claimed on this Windows-only
machine. Existing role-specific compatibility tests deliberately retain the old
role where they verify the rolling bridge.

## Rohan independent QA

[Assigned QA handoff](https://trello.com/c/aNQtIPq3); [hosted cutover and retirement operator gate](https://trello.com/c/9h7BYM2W). These remain uncompleted independently of implementation closure.

Use matching merged revisions and the refreshed private env handoff. Verify actual
business/Driver/Admin workflows on the new runtime role, including tenant denial,
denied self-verification, signed document reads and private trade/trip messages.
Use two parties plus an outsider; include an old token and a freshly issued token
during the compatibility window. Verify original private photos still open.

After13 December account recovery, follow the coordinated release checklist.
Record real hosted revision, object-upload/download behavior after writer cutover,
worker tick/queue results and private Realtime delivery. Database metadata and
mocked HTTP do not prove those results. Implementation closure and independent QA are separate; keep QA incomplete until tested.

## Migration connection correction

The temporary initial apply helper used transaction pooling. Each migration and
ledger insertion committed in one transaction, but session advisory locks across
files require session affinity; that helper mode was incorrect. No held migration
locks remained when checked. The original owner5432 session connection was then
verified, the full apply/status was repeated as an all-OK no-op, and a CLI guard
now rejects mutating migration commands on shared/dedicated Supabase6543 pools.
Unit tests exercise the actual early CLI failure before network connection.
Single-transaction rollback fixtures may still use transaction pooling safely.
See [Supabase connection modes](https://supabase.com/docs/guides/database/connecting-to-postgres).

The canonical publishable key was separately validated and anonymous download of
a known copied private object was denied (HTTP404); no object path/content was
logged. Storage has no user-readable object policies. Final connected coverage
includes the installed worker/Vault test as well as the three cases above.

## Final implementation verification

The final API suite passes 360 tests across 67 files, all seven workspace typechecks and the API build pass, and four installed-schema canonical connected cases pass. A fresh private-object verification copied zero objects and verified all 35 existing copies by hash. Migration status validates every available applied file through 176, including the frozen historical 172 bytes. The refreshed AES-256 local handoff covers all 91 template variables and round-trips without plaintext staging. Hosted writer cutover, worker delivery, real Realtime transport and final retirement remain a separately tracked release gate; fresh-cluster replay is not claimed.
