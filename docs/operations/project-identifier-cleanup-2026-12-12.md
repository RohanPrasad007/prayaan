# Project identifier cleanup - 12 December 2026

This explicit user-requested cleanup supersedes earlier instructions to retain
retired product-name spellings in working source and historical reference docs.
VT remains the repository/workspace/service name; Prayaan remains the configured
product and canonical runtime/EAS identity. There is one canonical database:
**vt-staging / tester / akshaytester5280@gmail.com / aqziacloliklfqxvtzjj**.

## Source and migration lineage

The cleanup covers application source/tests, examples, scripts, configuration,
reference filenames and Office-document XML, active/archived docs and SQL. The
catalogue export is `data/reference/vt-catalogue.tsv`, with references updated.
Git commit history and third-party installed dependencies are not rewritten.

123 previously applied SQL source files are explicitly normalized to VT technical
identifiers. This is a reviewed source normalization exception, not permission to
edit arbitrary applied SQL or repair its ledger. The exact prior checksums and
exact normalized-source checksum are recorded in
`infra/database/migration-source-lineage.json`. The runner accepts prior hashes
only when both filename and the entire current normalized source match the
reviewed record. A later unrelated edit or filename mismatch still fails closed.
No database ledger checksum, source, timestamp or historical row is rewritten;
no applied SQL is replayed. Line-ending compatibility remains explicit. The
existing independently reviewed external migration167 exception is unchanged.

Normalized bootstrap identifiers describe new initialization/replay source; they
do not claim existing external infrastructure resources were renamed in place.
Connected runtime uses only `prayaan_api` and `prayaan_meta.schema_migrations`.
Do not infer migration state from rewritten historical prose or provision a
different database. A fresh full replay remains a separate isolated-database
verification; connected status/apply validates the existing canonical ledger.

## Current runtime boundaries

New Realtime tokens contain only the canonical `prayaan_user_id`. Forward
migration186 makes the private-topic bridge use that claim and the existing
membership predicate, with the same authenticated execute ACL and fixed search
path. Alternate-claim-only tokens no longer grant access. Migration186 is applied
on the canonical VT project. Worker matching and password provisioning use the
canonical names. The Redis auth prefix is now VT; existing transient counters
under a retired namespace expire independently. Apply matching API builds as one
coordinated release; do not run an unreviewed mixture of configuration versions.

App-local adapters and tests retain VT-to-Prayaan aliases only. Retired-name
storage and QR aliases are removed from source. This deliberately removes that
older-client compatibility: reconcile pending work using its original installed
app/session/keys before upgrading; do not uninstall or force-resubmit uncertain
operations. New native package identity is unchanged by this cleanup. Fresh login
and authoritative server readback may be required; no cross-package private-data
transfer is promised. The Android collector now inspects the current package
only. Independent Android acceptance remains on Rohan's existing Review card.

## Private storage and environments

The canonical `prayaan-private` bucket is private. All37 source private objects
were downloaded and hash-verified against the destination; two changed/missing
copies were refreshed and no object was deleted. Local API configuration and the
example now use `STORAGE_BUCKET=prayaan-private`. No credentials are printed or
rotated. The environment archive is regenerated after this change before sharing it. The private-copy utility now requires an explicit source bucket instead of guessing a retired resource name. Hosted settings/rebuilds and final external
resource retirement remain on the separate13 December release gate; this source
cleanup does not claim a completed hosted deployment or native cutover.

## Verification

Migration status accepts the retained original ledger; only forward186 was
applied. Lineage tests validate every normalized file and reject tampering and
filename changes. Connected RLS, canonical runtime integrity, private Realtime
membership and worker metadata checks use current names. Frontend suites cover
346 Driver,497 Fleet and575 Vendor tests. Final API, types, lint, docs/contracts,
reference-document and zero-occurrence audit results are recorded with the PR.

## Final local results

The case-insensitive audit covers1,866 repository files, paths and four Office
archives, plus ignored first-party files outside installed dependencies and Git
history: zero retired-name matches. Stale untracked build output and the generated
old Android project/APKs were reversibly archived outside the VT checkout under
`project-VT/output/vt-build-cache-before-identifier-cleanup-20261212`; nothing was
deleted. Generate the next native project from current Expo configuration.

API unit396 tests and the additional source-lineage tests pass. Driver346,
Fleet497 and Vendor575 tests pass.18 browser scenarios were checked:17 passed
in the combined run, and the mobile packing dialog regression passed after its
grid sizing correction on a focused rerun. Seven workspace typechecks, workspace
lint (existing198 Driver warnings, zero errors), API build, OpenAPI/contracts,
296-document link check and env-template/handoff tests pass. Connected canonical
runtime/RLS/worker/profile tests and the private Storage upload/read/derivative/
signed-download pipeline pass. The first cold API run hit a five-second test
limit and a renamed fixture assertion; the corrected suite passed with30-second
per-test allowance. A fresh empty-database replay and hosted/device acceptance
are not claimed.

The current AES-256 handoff is `project-VT/output/vt-full-local-env-handoff-2026-12-12.zip`:
seven files /91 variables, schema/current-values and canonical owner/runtime
connections verified. Its password stays in the local Windows-protected store.
Independent acceptance: [Rohan Review](https://trello.com/c/UTebwocB).
