import { z } from 'zod';
import { ApiError } from './errors.js';

/** Keep item, weight and volume arithmetic in their declared storage precision. */
export function splitUnits(value: string, places: number): bigint {
  if (!/^\d+(?:\.\d+)?$/.test(value))
    throw new ApiError(
      400,
      'INVALID_SPLIT_QUANTITY',
      'Use a nonnegative decimal quantity',
    );
  const [whole, fraction = ''] = value.split('.');
  if (fraction.length > places || whole!.length > 14)
    throw new ApiError(
      400,
      'INVALID_SPLIT_PRECISION',
      'Quantity exceeds the supported precision',
    );
  return (
    BigInt(whole!) * 10n ** BigInt(places) +
    BigInt(fraction.padEnd(places, '0') || '0')
  );
}
export function splitDecimal(value: bigint, places: number): string {
  const digits = value.toString().padStart(places + 1, '0');
  return places
    ? `${digits.slice(0, -places)}.${digits.slice(-places)}`
    : digits;
}
const decimal = (places: number) =>
  z.string().regex(new RegExp(`^\\d{1,14}(?:\\.\\d{1,${places}})?$`));
export const splitItemSchema = z.strictObject({
  orderItemId: z.uuid(),
  quantity: decimal(4),
});
export const splitDropSchema = z.strictObject({
  location: z.strictObject({
    locationId: z.uuid(),
    version: z.number().int().positive(),
  }),
  plannedWeightKg: decimal(3),
  plannedVolumeM3: decimal(6),
  plannedPackageCount: z.number().int().nonnegative().max(1_000_000),
  items: z.array(splitItemSchema).min(1).max(100),
});
export const splitPlanSchema = z.strictObject({
  expectedOrderVersion: z.number().int().positive(),
  expectedConsignmentVersion: z.number().int().positive(),
  expectedPlanVersion: z.number().int().nonnegative(),
  approved: z.literal(true),
  drops: z.array(splitDropSchema).min(2).max(4),
});
export type SplitDropInput = z.infer<typeof splitDropSchema>;
export type SplitCargo = {
  weightKg: string;
  volumeM3: string;
  packageCount: number;
  items: { orderItemId: string; quantity: string }[];
};

/** Every approved allocation comes from one parent; there is no implicit residual drop. */
export function validateSplitAllocations(
  drops: readonly SplitDropInput[],
  cargo: SplitCargo,
) {
  if (
    drops.length < 2 ||
    drops.length > 4 ||
    new Set(drops.map((d) => d.location.locationId)).size !== drops.length
  )
    throw new ApiError(
      400,
      'INVALID_SPLIT_STOPS',
      'Choose two to four distinct confirmed Buyer gates',
    );
  const expected = new Map(
    cargo.items.map((i) => [i.orderItemId, splitUnits(i.quantity, 4)]),
  );
  if (!expected.size || expected.size !== cargo.items.length)
    throw new ApiError(
      409,
      'SPLIT_ITEMS_INCOMPLETE',
      'Current parent order items are required',
    );
  const quantities = new Map<string, bigint>();
  let weight = 0n,
    volume = 0n,
    packages = 0;
  for (const drop of drops) {
    const seen = new Set<string>();
    let nonempty = false;
    for (const item of drop.items) {
      if (!expected.has(item.orderItemId) || seen.has(item.orderItemId))
        throw new ApiError(
          400,
          'INVALID_SPLIT_ITEMS',
          'Allocation items must identify unique lines of this consignment',
        );
      seen.add(item.orderItemId);
      const quantity = splitUnits(item.quantity, 4);
      nonempty ||= quantity > 0n;
      quantities.set(
        item.orderItemId,
        (quantities.get(item.orderItemId) ?? 0n) + quantity,
      );
    }
    if (
      !nonempty ||
      splitUnits(drop.plannedWeightKg, 3) <= 0n ||
      splitUnits(drop.plannedVolumeM3, 6) <= 0n ||
      !Number.isSafeInteger(drop.plannedPackageCount) ||
      drop.plannedPackageCount < 0
    )
      throw new ApiError(
        400,
        'EMPTY_SPLIT_DROP',
        'Each drop needs positive goods, weight and volume and an explicit package count',
      );
    weight += splitUnits(drop.plannedWeightKg, 3);
    volume += splitUnits(drop.plannedVolumeM3, 6);
    packages += drop.plannedPackageCount;
  }
  if (
    [...expected].some(([id, quantity]) => quantities.get(id) !== quantity) ||
    weight !== splitUnits(cargo.weightKg, 3) ||
    volume !== splitUnits(cargo.volumeM3, 6) ||
    packages !== cargo.packageCount
  )
    throw new ApiError(
      409,
      'SPLIT_TOTAL_MISMATCH',
      'Explicit drop allocations must total the complete current consignment',
    );
}

export type SplitMeasuredCargo = Pick<
  SplitCargo,
  'weightKg' | 'packageCount' | 'items'
>;
/** Physical remaining cargo uses measured loading, never the originally ordered quantity. */
export function splitRemainingCargo(
  loaded: SplitMeasuredCargo,
  unloaded: readonly SplitMeasuredCargo[],
) {
  let weight = splitUnits(loaded.weightKg, 3),
    packages = BigInt(loaded.packageCount);
  const items = new Map(
    loaded.items.map((i) => [i.orderItemId, splitUnits(i.quantity, 4)]),
  );
  for (const drop of unloaded) {
    weight -= splitUnits(drop.weightKg, 3);
    packages -= BigInt(drop.packageCount);
    const seen = new Set<string>();
    for (const item of drop.items) {
      if (!items.has(item.orderItemId) || seen.has(item.orderItemId))
        throw new ApiError(
          409,
          'SPLIT_MEASUREMENT_CONFLICT',
          'Measured lines do not match the actual loaded cargo',
        );
      seen.add(item.orderItemId);
      items.set(
        item.orderItemId,
        items.get(item.orderItemId)! - splitUnits(item.quantity, 4),
      );
    }
  }
  if (weight < 0n || packages < 0n || [...items.values()].some((n) => n < 0n))
    throw new ApiError(
      409,
      'SPLIT_OVER_UNLOAD',
      'Unloaded quantities exceed actual remaining onboard cargo',
    );
  return {
    weightKg: splitDecimal(weight, 3),
    packageCount: Number(packages),
    items: [...items].map(([orderItemId, quantity]) => ({
      orderItemId,
      quantity: splitDecimal(quantity, 4),
    })),
    empty:
      weight === 0n &&
      packages === 0n &&
      [...items.values()].every((n) => n === 0n),
  };
}

/** A whole-load tolerance cannot invent an actual loaded baseline for each gate.
 * Compare the approved allocation exactly; any per-gate variance needs review. */
export function splitWeightAssessment(planned: string, actual: string) {
  const delta = splitUnits(actual, 3) - splitUnits(planned, 3);
  return {
    deltaKg: `${delta < 0n ? '-' : ''}${splitDecimal(delta < 0n ? -delta : delta, 3)}`,
    deltaPercent: delta === 0n ? '0' : null,
    classification:
      delta === 0n ? ('EXACT' as const) : ('UNCONFIGURED' as const),
  };
}
