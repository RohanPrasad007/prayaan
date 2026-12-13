import { z } from 'zod';
import { ApiError } from './errors.js';

const decimal4 = z
  .string()
  .max(23)
  .regex(/^(?:0|[1-9]\d*)(?:\.\d{1,4})?$/);
const dimensionMm = z.number().int().min(1).max(20_000);

export const packingLineSchema = z.object({
  quantity: decimal4,
  unitsPerPack: decimal4,
  lengthMm: dimensionMm,
  widthMm: dimensionMm,
  heightMm: dimensionMm,
  grossWeightGrams: z.number().int().min(1).max(100_000_000),
  stackable: z.boolean(),
  packageType: z.string().trim().min(2).max(60),
});

export const packingProfileDeclarationSchema = packingLineSchema
  .omit({
    quantity: true,
  })
  .extend({
    maxStackHeightMm: dimensionMm.optional(),
  })
  .superRefine((value, context) => {
    if (value.maxStackHeightMm && !value.stackable)
      context.addIssue({
        code: 'custom',
        message: 'Only stackable packs can declare a stack height',
      });
    if (value.maxStackHeightMm && value.maxStackHeightMm < value.heightMm)
      context.addIssue({
        code: 'custom',
        message: 'Stack height cannot be shorter than the package',
      });
  });

export type PackingLine = z.infer<typeof packingLineSchema>;

export function quantityUnits4(value: string): bigint {
  if (!decimal4.safeParse(value).success)
    throw new ApiError(
      400,
      'INVALID_PACKING_QUANTITY',
      'Packing quantity needs up to four decimal places',
    );
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole!) * 10_000n + BigInt(fraction.padEnd(4, '0') || '0');
}

function decimal(value: bigint, scale: bigint, digits: number): string {
  return `${value / scale}.${(value % scale).toString().padStart(digits, '0')}`;
}

/** Conservative physical load plan; partial packs still consume a full outer package. */
export function calculatePackingPlan(input: readonly PackingLine[]) {
  if (!input.length || input.length > 100)
    throw new ApiError(
      400,
      'INVALID_PACKING_PLAN',
      'Use 1 to 100 packing lines',
    );
  let totalPackages = 0n;
  let totalWeightGrams = 0n;
  let totalVolumeMm3 = 0n;
  let nonStackableFloorMm2 = 0n;
  let hasPartialPack = false;
  const lines = input.map((raw) => {
    const line = packingLineSchema.parse(raw);
    const quantity = quantityUnits4(line.quantity);
    const unitsPerPack = quantityUnits4(line.unitsPerPack);
    if (!quantity || !unitsPerPack)
      throw new ApiError(
        400,
        'INVALID_PACKING_PLAN',
        'Quantity and units per pack must be positive',
      );
    const packageCount = (quantity + unitsPerPack - 1n) / unitsPerPack;
    if (packageCount > 100_000n)
      throw new ApiError(
        400,
        'PACKING_PLAN_TOO_LARGE',
        `Packing package count is ${packageCount}; planning limit is 100000 packages. Ask the seller to review sale units per outer pack.`,
        undefined,
        {
          metric: 'packageCount',
          calculated: packageCount.toString(),
          limit: '100000',
          unit: 'packages',
        },
      );
    const partialPack = quantity % unitsPerPack !== 0n;
    const weightGrams = packageCount * BigInt(line.grossWeightGrams);
    const volumeMm3 =
      packageCount *
      BigInt(line.lengthMm) *
      BigInt(line.widthMm) *
      BigInt(line.heightMm);
    totalPackages += packageCount;
    totalWeightGrams += weightGrams;
    totalVolumeMm3 += volumeMm3;
    if (!line.stackable)
      nonStackableFloorMm2 +=
        packageCount * BigInt(line.lengthMm) * BigInt(line.widthMm);
    hasPartialPack ||= partialPack;
    return {
      ...line,
      packageCount: Number(packageCount),
      partialPack,
      grossWeightKgUpperBound: decimal(weightGrams, 1_000n, 3),
      volumeM3: decimal((volumeMm3 + 99_999n) / 100_000n, 10_000n, 4),
    };
  });
  const exceeded =
    totalPackages > 100_000n
      ? {
          metric: 'packageCount',
          calculated: totalPackages.toString(),
          limit: '100000',
          unit: 'packages',
        }
      : totalWeightGrams > 100_000_000n
        ? {
            metric: 'grossWeightKgUpperBound',
            calculated: decimal(totalWeightGrams, 1000n, 3),
            limit: '100000',
            unit: 'kg',
          }
        : totalVolumeMm3 > 1_000_000_000_000n
          ? {
              metric: 'volumeM3',
              calculated: decimal(
                (totalVolumeMm3 + 99_999n) / 100_000n,
                10_000n,
                4,
              ),
              limit: '1000',
              unit: 'm³',
            }
          : null;
  if (exceeded)
    throw new ApiError(
      400,
      'PACKING_PLAN_TOO_LARGE',
      `Packing ${exceeded.metric} is ${exceeded.calculated} ${exceeded.unit}; planning limit is ${exceeded.limit} ${exceeded.unit}. Ask the seller to review the linked packing version, sale unit and dimensions; do not change agreed units without consent.`,
      undefined,
      exceeded,
    );
  return {
    lines,
    packageCount: Number(totalPackages),
    grossWeightKgUpperBound: decimal(totalWeightGrams, 1_000n, 3),
    volumeM3: decimal((totalVolumeMm3 + 99_999n) / 100_000n, 10_000n, 4),
    nonStackableFloorM2: decimal(nonStackableFloorMm2, 1_000_000n, 6),
    hasPartialPack,
    measurementSource: 'SELLER_DECLARED_PLANNING' as const,
    finalPackedMeasurementRequired: false as const,
  };
}
