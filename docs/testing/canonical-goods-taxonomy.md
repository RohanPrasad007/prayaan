# Canonical goods taxonomy repair — 8 December 2026

**Subsequent read-only Vendor verification, 12 December:** [full taxonomy selection evidence](vendor-taxonomy-selection-2026-12-12.md) confirms every approved source goods path remains present. Current global totals include an additional referenced Weight test entry; the original 8 December applied reconciliation counts below remain dated evidence, not a new database repair.

## Approved source and policy

Source: supplied B2B_Product_Catalogue_All_Categories.xlsx, Category Hierarchy, rows 2–1510. The source SHA256 is recorded in migration 150. The hierarchy and Product Master agree: 37 categories, 356 subcategory paths and 1,509 types. The reviewed TSV is kept at data/reference/vt-catalogue.tsv; its old `Mos` typo is corrected to workbook `Modems`.

The approved active catalogue excludes 45 non-physical services: **36 categories and 1,464 goods**. Custom products remain supported by the existing listing API/form. Non-workbook entries and services are archived, not deleted from historical records. Active reference endpoints exclude archived entries, and new lots cannot use their IDs. Seller-owned historical listing reads and order records remain preserved.

## Root cause and repair

The old script used SWCAT/SWTYPE hash codes; migration 145 independently used B2B workbook-row codes. Both upserted only on code, and their verification counted only their own source. Database uniqueness did not enforce logical taxonomy identity. The form independently looked up category and product by display name.

Migration 150 is the single reconciliation implementation used by the seed command. It uses NFKC/case/edge-whitespace normalized keys and discovers every foreign key into the two taxonomy tables. Canonical rows prefer the most directly referenced existing IDs; UUID ordering resolves ties. Category selection uses its direct business references; commodity selection uses all incoming business references. All affected tables are locked while references are counted and changed. Existing UUIDs are retained for the canonical rows. Duplicate references are remapped before duplicates are deleted. Unique business-record conflicts abort rather than discarding or guessing how to merge business data.

Unmatched rows and services are archived; their category references are canonicalized. Logical active-name/path unique indexes prevent a different code prefix recreating duplicates. Old applied migrations are unchanged. Do not replay historical seed SQL manually: rerunning old seeds can now correctly fail a uniqueness check.

The Vendor form sends commodity/category/subcategory from the same selected reference row. Custom-product fallbacks remain intact.

## Script

From the repository root:

```sh
npm run seed:catalogue -- --backup-dir /absolute/private/path/taxonomy-backups
npm run seed:catalogue -- --apply --backup-dir /absolute/private/path/taxonomy-backups
```

Default mode runs the real reconciliation in a transaction, produces a report and rolls back. `--apply` commits and records the migration checksum in the existing ledger under the normal migration lock. The command loads apps/api/.env, verifies the configured VT target and uses its administrative DATABASE_URL. No credentials are printed. Each invocation creates a new private snapshot of both taxonomy tables and every directly referencing table before writes. Backups must be outside Git; files are mode 0600 and new directories 0700.

Business-record comparison allows only commodity_id/category_id changes and requires every other value and row count to remain identical. Unexpected constraints, unsupported composite FKs or preservation failures roll back the entire transaction. Future reference tables without the expected id column also fail the pre-write snapshot rather than being skipped.

## Applied evidence

Approved guarded vt-staging application: 8 December 2026, 11:18 UTC. Before: 75 active categories / 3,019 active commodities. After: 38 total categories / 36 active; 1,511 total commodities / 1,464 active. 37 duplicate category IDs and 1,508 duplicate commodity IDs were remapped. All referencing business rows passed non-taxonomy-field preservation. No listings, orders or financial history were deleted. Private snapshots/reports were created under `/tmp/vt-taxonomy-reconciliation-backups` and copied with restrictive permissions to `/Users/rohanprasad/.t3/userdata/backups/vt-taxonomy-20261208`. Retain them securely outside this PR.

A second dry run reports zero category and commodity remaps, unchanged counts and preserved business records. API HTTP/database acceptance creates Agricultural supplies → Aquaculture → Fish feed using the exact returned category ID, filters it correctly and rejects archived service IDs; synthetic fixture records are cleaned up. The isolated transactional schema test covers both seed families, a previously unknown referencing table, reference preservation, conflicting unique references with rollback, services/unmatched archival, repeat execution and uniqueness enforcement. The source test compares every staged goods path to the reviewed TSV, rather than prefix-filtered counts.

## Recovery and release

A dry run always rolls back. For recovery after commit, use the private before snapshot and mapping report in a maintenance window: first check for subsequent writes, then prepare a reviewed compensating migration restoring old taxonomy rows/flags and each affected row's original reference. The new active uniqueness indexes must be addressed before restoring duplicate active rows. Do not blindly overwrite whole business tables or remove migration-ledger rows. Unrelated writes since the snapshot must be retained. The snapshot is recovery input, not an automatically safe point-in-time restore.

Frontend deployment must include the paired form fix. Refresh existing catalogue/listing dialogs after deployment so they fetch current reference IDs; cached IDs of deleted duplicate rows are no longer valid. Hosted browser acceptance remains separate from connected API and component tests if browser/deployment access is unavailable.
