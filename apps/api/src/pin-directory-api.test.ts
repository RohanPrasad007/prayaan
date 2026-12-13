import { expect, it } from "vitest";
import { fetchOfficialPinDirectory, pinApiSourceDate } from "./pin-directory-api.js";

const updated = Math.floor(Date.parse("2025-10-03T04:04:14Z") / 1_000);

it("uses the API update timestamp as the dated directory snapshot", () => {
  expect(pinApiSourceDate(updated)).toBe("2025-10-03");
  expect(() => pinApiSourceDate("2025-10-03")).toThrow("PIN_API_METADATA_INVALID");
});

it("retrieves every page of one stable official API snapshot", async () => {
  const offsets: number[] = [];
  const request = (async (url: URL) => {
    const offset = Number(url.searchParams.get("offset"));
    offsets.push(offset);
    const count = Math.min(5_000, 50_001 - offset);
    return Response.json({ total: 50_001, count, offset: String(offset), updated,
      records: Array.from({ length: count }, (_, index) => ({ pincode: String(offset + index) })) });
  }) as typeof fetch;
  const result = await fetchOfficialPinDirectory("test-key", request, 0);
  expect(result.sourceDate).toBe("2025-10-03");
  expect(result.total).toBe(50_001);
  expect(result.rows).toHaveLength(50_001);
  expect(offsets).toEqual([0, 5_000, 10_000, 15_000, 20_000, 25_000, 30_000,
    35_000, 40_000, 45_000, 50_000]);
});

it("rejects a changed source version before database replacement", async () => {
  const request = (async (url: URL) => {
    const offset = Number(url.searchParams.get("offset"));
    return Response.json({ total: 50_000, count: 5_000, offset,
      updated: updated + (offset ? 1 : 0), records: Array.from({ length: 5_000 }, () => ({})) });
  }) as typeof fetch;
  await expect(fetchOfficialPinDirectory("test-key", request, 0))
    .rejects.toThrow("PIN_API_SNAPSHOT_CHANGED_OR_INCOMPLETE");
});
