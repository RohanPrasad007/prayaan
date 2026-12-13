# VT name migration

**12 December superseding cleanup:** [project identifier cleanup](project-identifier-cleanup-2026-12-12.md) removes retired-name compatibility and normalizes historical source under exact checksum lineage. Local private Storage now uses the verified canonical bucket. Earlier compatibility descriptions below are dated history; they do not establish current aliases, deployed resource names or a completed hosted/native cutover.

[Android identity migration and rollback](android-identity-migration.md) now defines the current package/EAS/storage/QR boundaries, safe old-outbox reconciliation and a read-only installed-version collector. Storage migration/logout races and credential-copy failure paths are covered by controlled tests. Independent installed-build, deep-link and FCM acceptance remains with Rohan; no physical-device cutover is claimed.

The [infrastructure bridge](prayaan-infra-cutover.md) is now applied through176:
new role/ledger/Realtime bridge and worker names are active locally/in the database,
with old-name compatibility retained.35 private objects are copied and hash-verified;
shared writer cutover and final retirement await coordinated hosted release.

VT remains the repository/workspace/service identity. Product display branding is
now environment-driven, with Prayaan configured and VT / VT Driver as code
fallbacks. See [current naming contract](../architecture/app-branding.md) and
[dated verification](../testing/app-branding-2026-12-11.md).

## Current compatibility boundaries

The deprecated `VT_*` origin/bypass env aliases are removed. Use the
canonical `VT_*` variables. New client storage keys use Prayaan names with guarded
legacy reads/deletion, QR generation uses `prayaan:consignment:` and Driver still
accepts old VT/VT QR prefixes. PostHog starts new events with `prayaan_`.
New Android package identity requires a native build and explicit old-outbox
reconciliation; it cannot read the previous package sandbox.

The legacy role/ledger view, old private writer bucket, Realtime aliases, Vault
entries and Redis protection identifiers remain where required by the applied
compatibility bridge. The new role/physical ledger and renamed worker are active;
this is no longer an entirely pending migration.
Historical SQL, reference provenance and archived documents retain their original
spelling. Never edit applied SQL or its migration ledger to hide a search result.
The [infrastructure implementation card](https://trello.com/c/1R2jkEPV) is Done.
The separate [13 December release gate](https://trello.com/c/9h7BYM2W) owns hosted
cutover and retirement. The current [11 December encrypted handoff](../team/environment-handoff.md)
includes the new fields and local runtime role; regenerate after any further env change.

## Historical search audit (6 December 2026)

The tracked repository still has about 800 text lines containing the old name. This is not 800 visible branding defects. The audit grouped 349 lines in applied SQL migrations and 158 in archived documents. Current apps account for 227 lines, chiefly persisted keys, database identifiers, old environment aliases, and tests. Current docs account for 45 lines, chiefly explaining those exact identifiers; scripts and other files account for the rest. Search totals vary by tool because some count occurrences and others count matching lines.

The safe naming pass changed the downloadable draft invoice filename, an obsolete API test-suite heading, Fleet test labels, and an outdated Driver backend reference. Future passes should retire one compatibility boundary at a time with an upgrade test: Android application identity and links, browser/native persisted state, hosted environment aliases, then external analytics/Redis/realtime/cron names. A raw search-and-replace would break existing app upgrades or the deployed database ledger.
