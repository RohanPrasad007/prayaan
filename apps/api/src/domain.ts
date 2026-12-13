import { ApiError } from './errors.js';

export function advanceMinor(totalMinor: bigint): bigint {
  if (totalMinor < 0n)
    throw new ApiError(400, 'INVALID_AMOUNT', 'Amount cannot be negative');
  return (totalMinor + 2n) / 5n;
}

// Preserve the legacy goods-only split; only explicitly versioned new orders
// use 20% of the whole checkout total. Never reinterpret historical payments.
export function orderAdvanceMinor(
  goodsMinor: bigint,
  freightMinor: bigint,
  chargesMinor: bigint = 0n,
  advanceSchedule?: string,
): bigint {
  if (freightMinor < 0n || chargesMinor < 0n)
    throw new ApiError(400, 'INVALID_AMOUNT', 'Amount cannot be negative');
  if (advanceSchedule === 'UPFRONT_20_TOTAL') {
    if (goodsMinor < 0n)
      throw new ApiError(400, 'INVALID_AMOUNT', 'Amount cannot be negative');
    return advanceMinor(goodsMinor + freightMinor + chargesMinor);
  }
  return advanceMinor(goodsMinor) + freightMinor + chargesMinor;
}

export function lineTotalMinor(
  unitPriceMinor: bigint,
  quantity: number,
): bigint {
  if (unitPriceMinor < 0n || !Number.isFinite(quantity) || quantity <= 0) {
    throw new ApiError(400, 'INVALID_AMOUNT', 'Invalid price or quantity');
  }
  const scaled = BigInt(Math.round(quantity * 10_000));
  return (unitPriceMinor * scaled + 5_000n) / 10_000n;
}

export function occupancy(
  input: { weightKg: number; volumeM3: number; packageEquivalent?: number },
  capacity: { weightKg: number; volumeM3: number; packageEquivalent: number },
): number {
  const ratios = [
    input.weightKg / capacity.weightKg,
    input.volumeM3 / capacity.volumeM3,
  ];
  if (input.packageEquivalent !== undefined)
    ratios.push(input.packageEquivalent / capacity.packageEquivalent);
  if (ratios.some((x) => !Number.isFinite(x) || x < 0))
    throw new ApiError(
      400,
      'INVALID_CAPACITY',
      'Capacity inputs must be positive and finite',
    );
  return Math.max(...ratios);
}

export function allocateMinor(
  total: bigint,
  shares: readonly number[],
): bigint[] {
  if (
    total < 0n ||
    shares.length === 0 ||
    shares.some((x) => !Number.isFinite(x) || x < 0)
  ) {
    throw new ApiError(400, 'INVALID_ALLOCATION', 'Invalid allocation inputs');
  }
  const sum = shares.reduce((a, b) => a + b, 0);
  if (sum <= 0)
    throw new ApiError(
      400,
      'INVALID_ALLOCATION',
      'At least one share must be positive',
    );
  const scale = 1_000_000_000;
  const weights = shares.map((x) => BigInt(Math.round((x / sum) * scale)));
  const denominator = weights.reduce((a, b) => a + b, 0n);
  const amounts = weights.map((w) => (total * w) / denominator);
  const remainder = total - amounts.reduce((a, b) => a + b, 0n);
  amounts[amounts.length - 1] = (amounts[amounts.length - 1] ?? 0n) + remainder;
  return amounts;
}

export function freightCostMinor(
  distanceM: number,
  rateMinorPerKm: bigint,
  multiplierBp: number,
  tollsMinor: bigint,
): bigint {
  if (
    !Number.isSafeInteger(distanceM) ||
    distanceM <= 0 ||
    rateMinorPerKm <= 0n ||
    !Number.isSafeInteger(multiplierBp) ||
    multiplierBp <= 0 ||
    tollsMinor < 0n
  ) {
    throw new ApiError(400, 'INVALID_FREIGHT', 'Invalid freight inputs');
  }
  return (
    (BigInt(distanceM) * rateMinorPerKm * BigInt(multiplierBp) + 5_000_000n) /
      10_000_000n +
    tollsMinor
  );
}

export function validateLegMembership(
  expectedIds: readonly string[],
  legs: readonly (readonly string[])[],
): void {
  const expected = new Set(expectedIds);
  const appearances = new Map<string, number[]>();
  legs.forEach((ids, index) => {
    if (new Set(ids).size !== ids.length)
      throw new ApiError(
        400,
        'DUPLICATE_CONSIGNMENT',
        'Consignment repeated on a leg',
      );
    for (const id of ids) {
      if (!expected.has(id))
        throw new ApiError(
          400,
          'INVALID_CONSIGNMENT',
          'Leg contains a foreign consignment',
        );
      appearances.set(id, [...(appearances.get(id) ?? []), index]);
    }
  });
  for (const id of expected) {
    const indices = appearances.get(id);
    if (
      !indices?.length ||
      indices.at(-1)! - indices[0]! + 1 !== indices.length
    ) {
      throw new ApiError(
        400,
        'DISCONTINUOUS_LOAD',
        'Each consignment must occupy consecutive route legs',
      );
    }
  }
}
