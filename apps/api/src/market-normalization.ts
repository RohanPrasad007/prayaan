import type { MarketPrice } from "./market-data.js";

export type NormalizedMarketPrice = MarketPrice & {
  unitCode: string;
  minPriceMinorPerUnit: number;
  maxPriceMinorPerUnit: number;
  modalPriceMinorPerUnit: number;
  conversion: "INR_PER_QUINTAL_TO_PAISE_PER_UNIT";
};

export function normalizeMarketPrice(price: MarketPrice, unitCode: string,
  kilogramsPerUnit: number): NormalizedMarketPrice | null {
  if (!Number.isFinite(kilogramsPerUnit) || kilogramsPerUnit <= 0) return null;
  // INR/quintal * 100 paise/INR * kg/unit / 100 kg/quintal.
  const values = [price.minPriceInrPerQuintal, price.maxPriceInrPerQuintal,
    price.modalPriceInrPerQuintal].map((value) => Math.round(value * kilogramsPerUnit));
  if (values.some((value) => !Number.isSafeInteger(value) || value <= 0)) return null;
  return { ...price, unitCode, minPriceMinorPerUnit: values[0]!,
    maxPriceMinorPerUnit: values[1]!, modalPriceMinorPerUnit: values[2]!,
    conversion: "INR_PER_QUINTAL_TO_PAISE_PER_UNIT" };
}
