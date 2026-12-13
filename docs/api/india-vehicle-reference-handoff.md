# India goods vehicle reference handoff

The guarded VT database migration `20261208014300_india_vehicle_reference.sql` imports all 85 data rows and eight category headings from [the source workbook](../references/fleet-owner/india-goods-transport-vehicles.xlsx). `GET /api/v1/reference/vehicle-categories` and `/reference/vehicle-models` return active records. Model responses include category code/name, manufacturer, model/body label, original workbook row number, indicative payload and weight-class text, typical use, and suggested canonical body/fuel options. The first two workbook rows lack a manufacturer model number; their body labels serve as reference names. This is a reference list, not 85 independently verified homologated SKUs.

The workbook itself describes values as indicative, compiled from listings as of October 2026. It mixes payload and GVW in some cells and has category/payload inconsistencies, including three-wheelers above 500 kg under the Micro heading. The migration preserves the source grouping and text but leaves numeric `payload_kg` and `volume_m3` null. Fleet must enter actual per-vehicle rated payload, usable volume, body, fuel and documents. Reference suggestions do not prove registration, interior dimensions, road suitability or cargo fit.

`POST /api/v1/vehicles` and `PATCH /api/v1/vehicles/:id` accept optional validated `bodyTypeCode` and `fuelType` alongside the existing free-text `bodyType`. Codes for specialized bodies include `TANKER`, `TIPPER`, `CAR_CARRIER`, `LOW_BED`, `LIVESTOCK`, `THREE_WHEELER`, `TWO_WHEELER`, `HAND_CART`, `CYCLE_RICKSHAW`, `CONTAINER` and the existing body codes. Fuel codes are `DIESEL`, `CNG`, `PETROL`, `ELECTRIC`, `HYBRID`, `MANUAL`, `OTHER`. Old records remain valid with null codes. Body-specific fit comparisons use the canonical code when supplied and otherwise compare normalized legacy text; separate refrigeration, hazardous-goods and length checks still apply. Fuel is descriptive, not a cargo-fit assertion.

Sample lookup: filter `/reference/vehicle-models` for `category_code=MICRO_LAST_MILE` and `catalog_row=4` to find the workbook's electric cargo two-wheeler reference. Use the returned `id` as `vehicleModelId` only after the Fleet user confirms the actual vehicle variant. The linked [Fleet UI card](https://trello.com/c/0qSTCZIE) owns selection and display. API and database tests cover row counts, category grouping, source status, schema codes and body comparison. Client browser acceptance remains separate.

Guarded `vt-staging` (`tester`, `aqziacloliklfqxvtzjj`) read-back on 8 December 2026 returned category `MICRO_LAST_MILE` ID `c1a0efd9-2c8d-4726-9b7f-925e330cf8cf` and workbook row 4 model ID `e28f6547-8864-4bc5-8195-565ab66473ca`. Specialized workbook row 65 has model ID `b6019bdb-612c-4a7a-b108-053b1cc10026`. These IDs are environment-specific; another fresh database generates different UUIDs. Resolve by category code and workbook row or manufacturer/model name before saving a vehicle.

Example relevant response fields for workbook row 4:

```json
{
  "id": "e28f6547-8864-4bc5-8195-565ab66473ca",
  "catalog_row": 4,
  "category_code": "MICRO_LAST_MILE",
  "model_name": "EV cargo scooters (e.g., Altigreen, Euler)",
  "manufacturer": "Various EV OEMs",
  "body_type_options": ["TWO_WHEELER"],
  "fuel_options": ["ELECTRIC"],
  "indicative_payload_text": "50–100 kg",
  "payload_kg": null,
  "volume_m3": null,
  "source": "UNVERIFIED"
}
```

Example `POST /api/v1/vehicles` body after the operator confirms a specific registered vehicle (the per-vehicle capacities are user declarations, not copied from the workbook):

```json
{
  "ownerBusinessId": "<authorized-fleet-business-uuid>",
  "vehicleModelId": "e28f6547-8864-4bc5-8195-565ab66473ca",
  "registrationNumber": "RJ14AB1234",
  "bodyType": "Electric cargo two-wheeler",
  "bodyTypeCode": "TWO_WHEELER",
  "fuelType": "ELECTRIC",
  "payloadKg": 70,
  "volumeM3": 0.4,
  "packageCapacity": 8
}
```

The registration and numeric values above illustrate the shape only and are not verified vehicle facts. The API responds `201` with the vehicle row, including `body_type_code` and `fuel_type`. It returns `422 INVALID_VEHICLE_MODEL` for an inactive or unknown model, `403` for a caller outside the Fleet business and `400` for invalid body/fuel codes. The Fleet UI should not prefill numeric payload from `indicative_payload_text`; show that text separately as reference context.
