# Listing packing contract

## Vendor client implementation

The [Vendor listing editor](https://trello.com/c/Ri4NGGO7) now provides required **Packing Profiles & Pack Size** on Create Listing and **Edit Listing**. Sellers select 1–20 active matching-unit profiles from a business-scoped library, choose one default, or create a measured profile inline using mm/cm/m and g/kg. Explicit decimal strings go to the API for exact conversion and range enforcement; the client does not round physical declarations or invent sizes. Inline creation is a separate library write: saving/attaching the listing remains an explicit action.

Edit Listing keeps stock changes separate from the packing replacement. Packing reads the fresh listing revision and PATCHes its originally edited revision. A background revision change blocks save until reload; stale/profile/version errors stay visible and cannot be reported as success. An unrelated selected business cannot edit this listing. The linked versions and listing revision survive the client adapter.

Seller order packing is select-only from each order item's authorized `packing_profiles`, with a current linked default pre-selected and no automatic save. It never queries the private profile library or creates an ad-hoc profile on Orders. Missing/archived/wrong-unit links block the save and point back to Listings; saved booked packing snapshots are not silently rewritten. **Save consignment packing** remains separate from final measured totals and **Confirm Staged at Loading Bay**. See [dated client verification](../testing/vendor-listing-packing-2026-12-11.md).

The API/database foundation merged in [PR #442](https://github.com/LaKsHaY5280/vt/pull/442), revision `37bb84312b7f4501539ccf68b39b73d2bcf8d33c`, for the [listing/API card](https://trello.com/c/vPvWjldx); do not deploy independently of the linked Vendor listing and upfront-checkout clients. Migration `20261211016800` is applied under the [reviewed canonical rollout](../operations/migration-rollout-2026-12-11.md); the earlier rollback-only checkpoint is superseded. Canonical database remains vt-staging in tester under akshaytester5280@gmail.com (`aqziacloliklfqxvtzjj`). Hosted verification is deferred until 13 December.

## Physical declarations

Existing `POST /packing/profiles` and `PUT /packing/profiles/:id` keep canonical declaration input: `unitsPerPack`, `packageType`, `stackable`, integer `lengthMm`, `widthMm`, `heightMm`, `grossWeightGrams`, optional `maxStackHeightMm`.

Alternatively use `length`, `width`, `height`, `dimensionUnit` (`mm`, `cm`, `m`), `grossWeight`, `weightUnit` (`g`, `kg`) and optional `maxStackHeight` in the same dimension unit, alongside the common fields. Values are decimal strings or finite numbers; up to six decimal places. Conversion uses integer arithmetic, never rounding: a sub-millimetre dimension or fractional gram fails. Existing size/weight/stack-height limits still apply. Canonical and explicit-unit fields cannot be mixed in one declaration.

Example declaration:

```json
{
  "unitsPerPack": "50",
  "packageType": "SACK",
  "stackable": true,
  "length": "0.6",
  "width": "0.4",
  "height": "0.3",
  "dimensionUnit": "m",
  "grossWeight": "12.5",
  "weightUnit": "kg"
}
```

This is a 600 x 400 x 300 mm physical pack weighing 12500 g. Sale quantity and package count are distinct; no commodity density or guessed bag size is used.

## Link versions to a listing

`POST /lots` now requires `packingProfiles`: 1-20 distinct `{profileId,profileVersion,isDefault}` entries with exactly one default. Each must be an active current seller-owned profile matching the listing sale unit. Existing lots receive no fabricated default; the seller must explicitly repair them.

`PATCH /lots/:id` takes `{expectedVersion,packingProfiles}` to replace links atomically under a listing lock and increment its revision. Active seller membership/capability required. Stale listing revision, archived listing, foreign seller/unit and archived selected profiles fail. New or revised links require the current profile version; an unchanged existing active same-unit version may remain deliberately pinned. The database independently enforces matching lot/profile seller and sale unit, immutable version FKs and at most one default.

Lot detail, catalogue and seller-list responses expose `packing_profiles`; each entry has `profileId`, `profileVersion`, `isDefault`, `name`, `saleUnitCode`, `archived` and canonical `declaration`. Published catalogue readers see only linked declarations, not the seller's private profile library, creator IDs or unrelated versions. Seller reads of draft lots remain private. Order-item reads expose currently authorized linked options; booked packing remains its immutable consignment version.

Editing a reusable profile does not silently modify a linked listing's version or an existing booking. In Edit Listing review the linked and library dimensions, click **Use version N for this listing**, then **Save listing packing** to explicitly adopt that exact version while preserving its default. Saving a library revision alone never applies it to a listing. An archived profile cannot be selected for a new booking.

## Initial booking and adjustments

Standard checkout, accepted-offer conversion and awarded-RFQ conversion initialize consignment packing version 1 from the default linked version and exact ordered quantities inside the order transaction. Missing valid defaults fail the transaction, including stock/order writes. Each partial outer pack consumes one full package; for 125 sale units at 50 per pack, the declaration above yields three packages, 37.500 kg upper bound and 0.2160 m3. This remains SELLER_DECLARED_PLANNING, never actual loading measurements or cargo readiness.

The narrow `app.initialize_lot_packing` function accepts only a consignment ID. It authorizes its buyer and new PLACED/PENDING state, reads linked declarations itself, computes bounded totals and writes an immutable snapshot; clients cannot supply fabricated lines/totals or declare another seller's profile. It does not accept a bank payment or freight price. No request route uses an owner connection.

Before staging, the existing seller packing-plan route may choose another active version linked to that exact order-item listing and matching sale unit. Quantities must still cover each item exactly; accepted/assigned/ready cargo keeps the existing replan/version guards. Arbitrary ad-hoc profiles from another lot are not valid choices. Booked history does not change when a listing's current default changes.

## Remaining work and release gate

Vendor now supports profile revision/archive from listing packing, preserving
immutable versions and requiring explicit relinking; Orders reads the pinned saved
planning summary. See [current management and acceptance](../testing/vendor-packing-management-2026-12-11.md).

The API implements [pre-order preview, booked freight and versioned simulated advance](../architecture/upfront-checkout-freight.md); matching Vendor listing/checkout clients are merged. Canonical167–171 are now applied through the [reviewed shared rollout](../operations/migration-rollout-2026-12-11.md). Use matching artifacts, explicitly repair legacy declarations and keep real-device/hosted/bank acceptance separate.

## Early load validation and correction

Offer acceptance and checkout share physical preflight without route-provider calls. `PACKING_PLAN_TOO_LARGE` includes `error.details` with failed `metric`, `calculated`, `limit`, `unit`, `bindings` (listing/profile/version, sale unit, ordered quantity and physical declaration) and seller recovery. An invalid individual listing is identified first; aggregate seller overflow reports all its selected bindings. Errors use only declarations already authorized for that caller. Existing limits and immutable booked snapshots stay enforced. A valid pre-order preview explicitly keeps final packed measurement required.

The editor shows explicit dimension/weight units, normalized dimensions, per-pack volume, suspicious-size warnings and an optional display estimate; server calculation remains authoritative. Successful checkout displays the version-bound server packing summary. KG and BAG are distinct commercial units: do not silently reinterpret an accepted trade. See [correction evidence and consent boundary](../testing/packing-version-correction-2026-12-12.md).
