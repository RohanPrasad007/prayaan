# Negotiated products and versioned responses

The [Vendor implementation](../architecture/vendor-negotiated-products.md) consumes the participant feed at `GET /offers/mine?businessId=...` and private `GET /offers/:id`. Paths are relative to `/api/v1`; normal session, membership and runtime RLS apply.

`items` contains every authorized product with current lot title/unit and numeric quantity/paise strings. `versions[].terms_snapshot.items` contains the proposed item set, exact `lineTotalMinor` and, for newly written versions, immutable `unitCode` and `title`. `totalMinor` is the sum of line totals, never an item price. `termsSnapshot`, `termsVersionId` and `versionNumber` identify the selected current/accepted snapshot in feed/detail. Only `accepted_version_id` identifies acceptance; missing versions are not repaired with the latest proposal. Missing legacy immutable unit metadata requires a new explicit counteroffer.

Example counter body for a mixed-unit offer, changing only the second line:

```json
{
  "responseType": "COUNTEROFFER",
  "businessId": "<selected responding business UUID>",
  "expectedVersion": 2,
  "items": [
    { "lotId": "<grain lot UUID>", "quantity": 2, "unitPriceMinor": 125 },
    { "lotId": "<oil lot UUID>", "quantity": 4, "unitPriceMinor": 225 }
  ]
}
```

`POST /offers/:id/respond` accepts optional positive `expectedVersion`; current Vendor always sends it. ACCEPT/REJECT send the same selected business/version but no items. The server validates the correct responding participant, deadline, version, unique anchor,1–20 products, same Seller, publication, MOQ and explicit stock/on-demand eligibility. A counter replaces the entire set atomically, so the UI must preserve all intended lines. `409 OFFER_VERSION_CHANGED` requires explicit refreshed review; `409 OFFER_CLOSED` must not become local acceptance. Acceptance/conversion return `OFFER_UNIT_SNAPSHOT_REQUIRED` or `OFFER_UNITS_CHANGED` when immutable sale units cannot be established. Normal packing/freight requirements still apply.

`POST /offers/:id/withdraw` accepts optional expectedVersion; current UI pins it. Applied migration171 aligns the trigger with the current proposing business for DRAFT/OPEN/COUNTERED. Matching API/client and independent authorization QA remain required. Existing orders are read back before conversion/retry; cancelled orders are not silently recreated. [Shared rollout](../operations/migration-rollout-2026-12-11.md).

Payment fields are independent: `paymentStatus`, `orderStatus`, `orderAdvanceDueMinor` and `advancePaymentRecord` with its actual status, paise amount, reference and demo flag. A simulation receipt is not escrow, bank credit or official verification. A successful advance flag without a matching receipt/amount is insufficient. See [test evidence](../testing/vendor-negotiated-products-2026-12-11.md) for verified versus pending acceptance.
