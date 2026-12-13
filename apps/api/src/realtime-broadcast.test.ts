import { afterEach, expect, it, vi } from "vitest";
import { config } from "./config.js";
import { broadcastBusinessEvent } from "./realtime-broadcast.js";
import { apiLogger } from "./logging.js";

const original = {
  url: config.SUPABASE_URL,
  key: config.SUPABASE_SERVICE_ROLE_KEY,
};
afterEach(() => {
  config.SUPABASE_URL = original.url;
  config.SUPABASE_SERVICE_ROLE_KEY = original.key;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("sends a private changed event without opening a Realtime socket", async () => {
  config.SUPABASE_URL = "https://example.supabase.co";
  config.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response(null, { status: 202 }));
  vi.stubGlobal("fetch", fetchMock);
  const id = "00000000-0000-4000-8000-000000000001";
  expect(await broadcastBusinessEvent("OFFER_MESSAGE_SENT", id)).toBe("SENT");
  const [url, init] = fetchMock.mock.calls[0]!;
  expect(url).toBe(`https://example.supabase.co/realtime/v1/api/broadcast/offer%3A${id}/events/changed?private=true`);
  expect(init.method).toBe("POST");
  expect(JSON.parse(String(init.body))).toEqual({ kind: "OFFER_MESSAGE_SENT" });
});

it("reports an HTTP rejection without blocking the durable worker", async () => {
  config.SUPABASE_URL = "https://example.supabase.co";
  config.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
  vi.spyOn(apiLogger, "warn");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 403 })));
  expect(await broadcastBusinessEvent("TRIP_DELIVERED", "00000000-0000-4000-8000-000000000001"))
    .toBe("UNAVAILABLE");
  expect(apiLogger.warn).toHaveBeenCalledWith({ kind: "TRIP_DELIVERED", status: 403 }, "Realtime broadcast rejected");
});

it("routes seller readiness to the assigned trip topic without exposing cargo details", async () => {
  config.SUPABASE_URL = "https://example.supabase.co";
  config.SUPABASE_SERVICE_ROLE_KEY = "test-service-key";
  const fetchMock = vi.fn(async (_url: string, _init: RequestInit) => new Response(null, { status: 202 }));
  vi.stubGlobal("fetch", fetchMock);
  const tripId = "00000000-0000-4000-8000-000000000002";
  const consignmentId = "00000000-0000-4000-8000-000000000003";
  expect(await broadcastBusinessEvent("CONSIGNMENT_READY_FOR_PICKUP", consignmentId,
    { tripId, origin: { address: "private warehouse" } })).toBe("SENT");
  const [url, init] = fetchMock.mock.calls[0]!;
  expect(url).toContain(`trip%3A${tripId}`);
  expect(String(init.body)).toBe(JSON.stringify({ kind: "CONSIGNMENT_READY_FOR_PICKUP" }));
  expect(await broadcastBusinessEvent("CONSIGNMENT_READY_FOR_PICKUP", consignmentId,
    { tripId: "invalid" })).toBe("SKIPPED");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
