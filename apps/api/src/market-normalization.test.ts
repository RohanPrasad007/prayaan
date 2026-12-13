import { expect, it } from "vitest";
import { normalizeMarketPrice } from "./market-normalization.js";
import type { MarketPrice } from "./market-data.js";

const price: MarketPrice = {
  state: "Delhi", district: "Delhi", market: "Azadpur", commodity: "Wheat", variety: "Other",
  arrivalDate: "06/11/2026", minPriceInrPerQuintal: 2000,
  maxPriceInrPerQuintal: 2500, modalPriceInrPerQuintal: 2300,
  source: "AGMARKNET_DATA_GOV_IN", fetchedAt: "2026-11-06T00:00:00.000Z",
  unit: "INR_PER_QUINTAL", freshness: "CURRENT",
};

it("converts INR per quintal into rounded paise for the selected mass unit", () => {
  expect(normalizeMarketPrice(price, "KG", 1)).toMatchObject({
    minPriceMinorPerUnit: 2000, maxPriceMinorPerUnit: 2500, modalPriceMinorPerUnit: 2300,
  });
  expect(normalizeMarketPrice(price, "TONNE", 1000)).toMatchObject({
    minPriceMinorPerUnit: 2_000_000, modalPriceMinorPerUnit: 2_300_000,
  });
  expect(normalizeMarketPrice(price, "QUINTAL", 100)).toMatchObject({
    minPriceMinorPerUnit: 200_000, modalPriceMinorPerUnit: 230_000,
  });
});

it("rejects invalid conversion factors and unsafe monetary integers", () => {
  expect(normalizeMarketPrice(price, "KG", 0)).toBeNull();
  expect(normalizeMarketPrice({ ...price, modalPriceInrPerQuintal: 1e15 }, "TONNE", 1000)).toBeNull();
});
