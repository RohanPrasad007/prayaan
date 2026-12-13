# Vendor full goods taxonomy selection

Implementation: [full taxonomy verification](https://trello.com/c/HxPJk4Ah). Independent [Rohan QA](https://trello.com/c/ScxwrHis) stays separate. See [verification](../testing/vendor-taxonomy-selection-2026-12-12.md) and the [canonical catalogue handoff](../api/b2b-product-catalogue-handoff.md).

## Source and active reference

The reviewed TSV/workbook has 37 categories, 356 category/subcategory paths and 1,509 goods/service types. The approved goods-only subset is **36 categories, 352 paths and 1,464 goods**, excluding 45 non-physical services. Existing custom/Other products remain permitted; taxonomy is classification, not proof of packing, inventory, price or transport suitability. Reference endpoints return the complete active catalogue without pagination. Never restore services as physical lots to match an obsolete card count.

On 12 December, a read-only check of `vt-staging` in `tester` under `akshaytester5280@gmail.com` verified every approved goods path. The active database also contained one additional Weight test category and commodity with no subcategory, linked to two lots and two weight policies: total 37 active categories / 1,465 commodities / 353 distinct category/subcategory values including that null path. These referenced fixtures were preserved. Those totals are not the workbook's original service-inclusive taxonomy. No migration or database write was made by this verification.

## Listing selectors

`SearchableSelect` is an explicitly selected combobox/listbox. It searches the full supplied options without truncation. The selected label is separate from the temporary search: typing unknown text, blur/outside close or Escape cannot replace a committed reference. Opening an existing value exposes all options. Arrow keys, Home/End and Enter select; the active option scrolls into view and Escape closes the list before closing its parent dialog. Accessible names, expanded state, active descendant and option state are exposed.

The listing form disables dependent selectors until their parent exists, clears lower selections and custom drafts on a parent change, and prevents reference choices during loading/error. Its explicit retry only reloads reference data. Other exposes bounded custom fields and does not create shared reference rows. Known commodity/category/subcategory IDs still come from the same selected reference row. Subscription, actual stock/price/location, declared units, packing profile and publication guards remain unchanged. Required listing fields have associated labels.

## Catalogue filters

The single reference request retains category/subcategory/product paths as well as deduplicated display names; service rows are excluded from goods filter metadata. Subcategories follow the selected category and product choices follow both selected parents. Each filter section supports case-insensitive search, scroll and explicit selection; searching itself does not change API filters. Custom category/subcategory names observed in actual listings remain available alongside the reference metadata.

Changing or removing a category clears its subcategory and commodity; changing or removing a subcategory clears its commodity. Both dropdown buttons and active chips use the same cascade. All filter changes reset pagination. Removing the combined price chip clears both bounds; an actual zero maximum displays as zero. Reset restores unfiltered newest sorting. The service sends category ID (or custom category name), subcategory name and product name through the existing catalogue contract.

No package, API schema, migration, environment variable or seed rewrite is required. This is Vendor UI/reference adaptation with existing source-data fixtures for tests. Production-build local journeys and direct database reads do not establish signed-in hosted acceptance; use Rohan's separate QA card and the matching release build.
