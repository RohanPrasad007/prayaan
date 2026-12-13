# Reference catalogue

The source file is [`data/reference/vt-catalogue.tsv`](../../data/reference/vt-catalogue.tsv).
It contains 37 main categories, 356 category/subcategory paths, and 1,509
product or service types. Forty-five nonphysical service types are reference
only and cannot become physical goods listings.

Historical migration `20261208014500` imported the workbook independently of
the older TSV seed. Migration `20261208015000_canonical_goods_taxonomy.sql`
reconciles those seed families, preserves canonical IDs/business history,
archives services/unmatched legacy rows and enforces active normalized-path
uniqueness. The goods-only result is **36 active categories and 1,464 goods
types**. Do not rerun the historical imports as separate competing catalogues.

Use the supported reconciliation script, default dry-run and private backups
in the [repair procedure](../testing/canonical-goods-taxonomy.md).
`npm run seed:catalogue` runs reconciliation with default rollback; it still
requires authorized database access and writes private backups. Only `--apply`
commits database changes. Check the intended database target before any apply.
Neither repair nor validation creates business/sample transaction data.
The [API handoff](../api/b2b-product-catalogue-handoff.md) describes active-row
reads and the same-returned-row rule for category/subcategory/commodity IDs.

Use `GET /api/v1/reference/commodity-categories` and
`GET /api/v1/reference/commodities` to read the catalogue. Group commodity
rows by category, then subcategory, and use the commodity ID when creating a
listing or RFQ. Active reads exclude archived services; historical rows may
still carry `item_kind: "SERVICE"`.

The Vendor listing form reads these references and offers “Other” at each
level. A known product is saved with its `commodity_id`; the API resolves its
category and subcategory and rejects mismatched IDs or names. An “Other”
product stays seller-entered on `product_lots` as `custom_commodity_name`,
with `category_id` or `custom_category_name` and `subcategory_name`. It does
not add an unreviewed row to `commodities`. Migration
`20261206010300_lot_custom_taxonomy.sql` adds these columns and backfills
category and subcategory for existing reference-linked lots. Apply the
migration before deploying API or Vendor revisions that use this contract.

The old marketplace seed is documented in the
[historical archive](../archive/demo-seed-2026-12-01.md) solely for cleanup
of previously created synthetic records.
