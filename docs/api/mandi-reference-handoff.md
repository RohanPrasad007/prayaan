# Mapped mandi reference: Vendor handoff

**Current implementation:** [PR #334](https://github.com/LaKsHaY5280/vt/pull/334) established the mapped contract; [PR #431](https://github.com/LaKsHaY5280/vt/pull/431) updated the official source adapter and added the Vendor catalogue reference panel. The [former resource](https://data.gov.in/apis/9ef84268-d588-465a-a308-a864a43d0070) has no API. The current resource is `35985678-0d79-46b4-9ed6-6f13308a1d24`.

## Verified local OGD integration (10 December 2026)

The [official variety-wise daily price resource](https://data.gov.in/resource/variety-wise-daily-market-prices-data-commodity)
(`35985678-0d79-46b4-9ed6-6f13308a1d24`) returned a current 9 December
Wheat record from Madhya Pradesh with market, variety, grade and min/modal/max
prices. It uses title-case fields (`Arrival_Date`, `Commodity`, `Min_Price`,
`Modal_Price`, `Max_Price`, etc.) and defaults to oldest-first results. The VT
adapter now requests `sort[Arrival_Date]=desc`, filters the official field names,
checks the response page size and rejects a truncated page. A live one-row
adapter probe returned a current record with all three prices.

The published sample key only supports small probes; it is not a deployable VT
credential. The existing active key in the Buzziee OGD account is stored only
in the ignored local API environment. A normal 50-row Wheat/Madhya Pradesh
provider request succeeded. The verified `vt-staging` database in Supabase
`tester` has one operator-reviewed Wheat/Madhya Pradesh mapping and watch;
`processMarketRefreshOne` saved a snapshot and set its next due time 24 hours
later. The mapped API returned HTTP 200, `AVAILABLE`, `LIVE`, and 50 rows.
This does not verify that the worker scheduler will run unattended. No other
commodity/state mapping is claimed. The Vendor panel shows source, date, unit,
min/modal/max and current/cached/stale/unavailable states without repricing.

The OGD account quota is not confirmed. Vercel rejected both connector and CLI
environment updates with HTTP 402 fair-use blocking, so `vt-api` has neither
the key nor current resource configuration and no hosted readback exists.
Hosted setup and [Rohan's Vendor QA](https://trello.com/c/FiNGbErl) are deferred
to 13 December. [Government Open Data License–India](https://data.gov.in/Godl)
allows lawful commercial use with attribution to the data provider, dataset
and license. Never label the separate Agmarknet 2.0 modal-only dashboard as a
min/max source or use either feed to reprice listings automatically.

## Official modal-price feed (8 December 2026)

The separate `GET /reference/market-prices/official-modal?commodity=Wheat&arrivalDate=2026-12-07&page=1&limit=50` route reads [Agmarknet 2.0's public dashboard API](https://api.agmarknet.gov.in/v1/daily-price-arrival/filters). A live 7 December wheat report returned market-level modal prices in INR per quintal; a Haryana report contained only nil-transaction markets and correctly yielded no prices. This official public feed does **not** return minimum, maximum, variety or grade in this dashboard. The route omits those fields, filters non-reporting markets, checks commodity/state/unit, and marks an older requested date stale. It is not a drop-in replacement for the reviewed mapped contract below. The endpoint has a 30-minute in-process cache. The guarded VT Postgres database now limits provider page fetches per India calendar day using AGMARKNET_MODAL_DAILY_FETCH_LIMIT (default 200) across all API instances. Optional Upstash Redis validates shared pages and coalesces identical fetches with a short lock; a competing request waits briefly for the shared page. An exhausted database budget or failed database guard returns 503 instead of bypassing the quota. Without Redis, the database budget still applies and only the page cache is process-local. It has no durable source snapshot; production activation and reuse terms still need review. The provider can return 429 or change its undocumented schema, in which case VT returns `MARKET_SOURCE_UNAVAILABLE` rather than fabricating a price.

Use the [endpoint reference](endpoint-reference.md#optional-integration-endpoints), generated [OpenAPI](openapi.yaml), and [TypeScript contract](../../packages/api-contract/src/generated.ts). All paths below have the `/api/v1` prefix and require a VT session.

## Request and display

The [RFQ/negotiation client](../architecture/trade-mandi-reference.md) now reuses the catalogue reference during RFQ creation/detail/quotation, initial negotiation and each Trade Chat product. Actual linked lot IDs supply canonical context; free-text RFQs require explicit commodity/state choices without title guessing. Reads use `limit=50` to match existing watched snapshot/cache pages, render at most five clearly identified returned observations, and never overwrite negotiated prices. [Controlled client/API evidence](../testing/trade-mandi-reference-2026-12-11.md) is separate from Rohan's independent acceptance and hosted verification.

`GET /reference/market-prices/mapped?commodityId=<vt-commodity-uuid>&state=<state>&unitCode=KG&offset=0&limit=50`

- `commodityId` is a VT commodity UUID. `state` selects an exact operator-reviewed state mapping; omit it only for an all-state mapping. `unitCode` is `KG`, `QUINTAL`, `MT`, or `TONNE`. `offset` defaults to 0; `limit` defaults to 50 and may be 1–99.
- The response contains `data`, `mapping`, `status`, `sourceMode`, `fetchedAt`, `offset`, `limit`, `hasMore`, `source`, and `notice`. Follow `offset + limit` only when `hasMore` is true.
- A mapped row retains source INR per quintal and adds `minPriceMinorPerUnit`, `modalPriceMinorPerUnit`, and `maxPriceMinorPerUnit` in rounded paise for the requested unit. The reviewed mapping names the source commodity, state, variety, market, and grade. Show the observation date and freshness beside each price.
- `UNMAPPED` means no reviewed mapping and returns empty `data` and `mapping: null`. `NO_DATA` means a mapped source page had no exact matching row. `UNAVAILABLE` means the source and usable snapshot are unavailable. `STALE` may come from a dated snapshot. Only `AVAILABLE`/current observations should look current; never substitute a commercial offer price or a synthetic benchmark.
- The reference is informational. It must never overwrite the negotiated offer, listing or order price. Keep its source and unit visible, including when conversion changes the numeric amount.

For a synthetic `Wheat` mapping to `Grade A` at `Test Mandi` with `FAQ` grade, a source modal price of ₹2,300 per quintal returns `modalPriceMinorPerUnit: 2300` for `KG` (₹23/kg). The connected fixture also asserts `minPriceMinorPerUnit: 2000` and `maxPriceMinorPerUnit: 2500`; rows with the wrong variety, market, or grade are excluded. These are **test data**, not current mandi prices.

## Local verification

The fixture in [`apps/api/src/market-mapping.test.ts`](../../apps/api/src/market-mapping.test.ts) creates and removes a synthetic commodity and operator mapping, serves the real API route on a loopback port, stubs the official provider response, and checks exact filtering and conversion. [`market-refresh.test.ts`](../../apps/api/src/market-refresh.test.ts) covers the saved snapshot and provider failure. Run only against an approved test database after `node scripts/check-db-target.mjs`:

```sh
npm exec --workspace=@vt/api -- vitest run src/market-data.test.ts src/market-mapping.test.ts src/market-refresh.test.ts --maxWorkers=1 --no-file-parallelism --testTimeout=60000
```

The original 12 fixture tests passed on 7 December 2026; PR #431 later passed 13 focused API tests and 249 Vendor tests. A local API can run with `npm run dev:api` and the documented environment. Do not treat a passing local live read as hosted activation. Client QA must test `UNMAPPED`, `UNAVAILABLE`, `NO_DATA`, `STALE`, `CACHE` and live `AVAILABLE` states when the hosted gate clears.
