# Driver item-level load handoff

## Scope

This contract lets the currently assigned Driver read the seller-specific order lines on an active trip, submit measured item counts for loading and unloading, and attach an immutable discrepancy explanation to each event. It does not turn a Driver measurement into a certified scale reading or change a payment amount.

## Read the manifest

`GET /api/v1/driver/trips/:tripId/load-manifest` requires a bound Driver session, an `ACKNOWLEDGED` assignment and a trip in `ACKNOWLEDGED` or `IN_PROGRESS`. The response is `Cache-Control: private, no-store`. A cancelled or replaced assignment gets `403 TRIP_ACCESS_DENIED`. Missing seller item lines get `409 MANIFEST_UNAVAILABLE`.

```json
{
  "data": {
    "tripId": "<trip UUID>",
    "quantityPrecision": "0.0001",
    "consignments": [
      {
        "consignmentId": "<consignment UUID>",
        "consignmentRef": "VT-CONS-…",
        "sellerBusinessId": "<seller business UUID>",
        "loadStatus": null,
        "items": [
          {
            "orderItemId": "<order item UUID>",
            "label": "Product snapshot",
            "unitCode": "KG",
            "orderedQuantity": "2.0000",
            "loadedQuantity": null
          }
        ]
      }
    ]
  }
}
```

Render each consignment separately. Display `orderedQuantity` as the LOAD baseline; after a confirmed LOAD, use `loadedQuantity` as the UNLOAD baseline. Keep the unit shown by the API. Do not infer another seller's line from an order total. The app should show an error and retry if this read fails; it must not invent a line or a count.

## Record quantities

`POST /api/v1/driver/trips/:tripId/load-events` accepts `kind: "LOAD" | "UNLOAD"`, `consignmentId`, `actualWeightKg`, `actualPackageCount`, `evidenceId`, optional `items: [{orderItemId, actualQuantity}]`, optional paired `grossWeightKg` and `tareWeightKg`, optional `scalePrecisionG`, and optional `varianceNote`. The note is trimmed and must be 3–1000 characters. Send `Idempotency-Key` and preserve the same key and complete body for a lost-response retry.

For a consignment with multiple order lines, submit exactly one count for **every** manifest `orderItemId`; missing, duplicate and foreign IDs return `400 INVALID_ITEM_COUNTS`. Omitting `items` returns `400 ITEM_COUNTS_REQUIRED`. The single-line legacy path remains accepted. Quantities are nonnegative with precision `0.0001`. The server checks the active assignment again on each write and returns `403 TRIP_ACCESS_DENIED` after revocation. LOAD requires seller readiness, accepted freight when applicable, a verified pickup code and matching evidence. UNLOAD requires a server-recorded LOAD; its item/weight/package baselines are the **actual loaded** values. A retained pickup review does not block recording an exact unload, but transit differences keep UNLOAD under review and block receiver handover. Migration 170 aligns receipt readiness without resolving or hiding the original pickup report; see [the 11 December evidence](../testing/unload-variance-2026-12-11.md).

```json
{
  "consignmentId": "<consignment UUID>",
  "kind": "LOAD",
  "actualWeightKg": 101,
  "actualPackageCount": 3,
  "evidenceId": "<LOADING evidence UUID>",
  "items": [
    { "orderItemId": "<first item UUID>", "actualQuantity": 1 },
    { "orderItemId": "<second item UUID>", "actualQuantity": 2 }
  ],
  "varianceNote": "Sealed bags counted with the seller"
}
```

The POST response includes the event's `variance_note` and a weight assessment with the policy version. Read `GET /api/v1/consignments/{consignmentId}/load-events` for persisted per-line `items` (`order_item_id`, `actual_quantity`) and `weight_assessment`; the current POST response also includes the saved item values. A client must
check the confirmed response/readback rather than echo its submitted counts as
proof of storage. A mismatch in package or item counts always requires review. Weight variance uses only the currently active jointly approved policy. Ordinary saved events are immutable. An explicit online UNLOAD correction before
handover preparation may revise values/note with a required correction reason,
expected revision and preserved previous snapshot; it is not an ordinary retry. A changed request body under the same idempotency key returns `409 IDEMPOTENCY_MISMATCH`; do not silently replace a confirmed measurement.

## Verification and remaining client work

The database migration `20261208014600_driver_load_manifest.sql` was applied to guarded `vt-staging` in the `tester` organization. The connected `weight-policy-db.test.ts` exercises two order lines, pre/post-load manifest reads, invalid item IDs, note readback, LOAD and UNLOAD, another-account denial and assignment revocation. It ran against the guarded database with synthetic fixtures and cleanup. API OpenAPI and generated contract types are in `docs/api/openapi.yaml` and `packages/api-contract/src/generated.ts`.

The Driver renders per-line actual counts and explanations, preserves stable
outbox identifiers and reads confirmed measurements back. The connected API
suite does not establish multi-line Android or hosted acceptance; run the
[current manual procedure](../testing/pooling-account-to-delivery.md).

## Audited correction and receipt readiness

Send `correction:{eventId,expectedRevision,reason}` with complete item counts and
the original evidence ID on the load-event POST with `kind:UNLOAD`. The server
rechecks current stop/assignment, snapshots previous values, increments the
revision and recalculates review. `MEASUREMENT_CHANGED` requires refresh; a changed
body under the same key remains an idempotency conflict. No automatic data repair
is authorized by this endpoint. Driver cannot self-resolve a real Fleet variance.

Receipt codes require complete saved item records and READY cargo/signed proof;
both issue and verify return `DELIVERY_EVIDENCE_NOT_READY` when invalid. Separate
scale/item/package checks still apply. See [current workflow](../domain/pooled-freight.md)
and the [manual correction procedure](../testing/pooling-account-to-delivery.md).
