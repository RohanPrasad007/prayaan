import { randomUUID } from "node:crypto";
import express from "express";
import { afterAll, afterEach, expect, it, vi } from "vitest";
import { config } from "./config.js";
import { adminPool, authPool, pool } from "./db.js";
import { processMarketRefreshOne } from "./market-refresh.js";
import references from "./routes/references.js";

const previousKey = config.DATA_GOV_IN_API_KEY;
const previousResource = config.AGMARKNET_RESOURCE_ID;
const nativeFetch = globalThis.fetch;
afterEach(() => {
  config.DATA_GOV_IN_API_KEY = previousKey;
  config.AGMARKNET_RESOURCE_ID = previousResource;
  vi.unstubAllGlobals();
});
afterAll(async () => { await Promise.all([pool.end(), authPool.end(), adminPool.end()]); });

it("stores a source page under the runtime read policy and preserves it after provider failure", async () => {
  const commodity = `MarketTest${randomUUID().slice(0, 8)}`;
  const watch = await adminPool.query<{ id: string }>(
    "insert into app.market_reference_watches (commodity,state) values ($1,'Delhi') returning id", [commodity],
  );
  const watchId = watch.rows[0]!.id;
  try {
    config.DATA_GOV_IN_API_KEY = "test-key";
    config.AGMARKNET_RESOURCE_ID = randomUUID();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ records: [{
      state: "Delhi", district: "Delhi", market: "Azadpur", commodity, variety: "Other",
      arrival_date: "04/11/2026", min_price: "2000", max_price: "2500", modal_price: "2300",
    }] }), { status: 200 })));
    expect(await processMarketRefreshOne(watchId)).toBe(true);
    const visible = await pool.query<{ prices: unknown[]; has_more: boolean }>(
      "select prices,has_more from app.market_reference_snapshots where watch_id=$1", [watchId],
    );
    expect(visible.rows).toHaveLength(1);
    expect(visible.rows[0]?.prices).toHaveLength(1);
    expect(visible.rows[0]?.has_more).toBe(false);

    await adminPool.query("update app.market_reference_watches set next_refresh_at=now() where id=$1", [watchId]);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("unavailable", { status: 503 })));
    expect(await processMarketRefreshOne(watchId)).toBe(true);
    const afterFailure = await adminPool.query<{ count: string; last_error_code: string }>(
      `select (select count(*)::text from app.market_reference_snapshots where watch_id=$1) as count,
         last_error_code from app.market_reference_watches where id=$1`, [watchId],
    );
    expect(afterFailure.rows[0]).toMatchObject({ count: "1", last_error_code: "PROVIDER_UNAVAILABLE" });
    const server = express().use(references).listen(0);
    try {
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("No test port");
      const response = await nativeFetch(`http://127.0.0.1:${address.port}/reference/market-prices?commodity=${commodity}&state=Delhi`);
      const body = await response.json();
      expect(response.status).toBe(200);
      expect(body).toMatchObject({ sourceMode: "SNAPSHOT", status: "STALE", hasMore: false });
      expect(body.data[0].freshness).toBe("STALE");
      expect(body.fetchedAt).toBeTruthy();
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  } finally {
    await adminPool.query("delete from app.market_reference_watches where id=$1", [watchId]);
  }
});
