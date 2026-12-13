import { z } from 'zod';
import {
  packingProfileDeclarationSchema,
  quantityUnits4,
} from './packing-plan.js';
const positiveUnits = packingProfileDeclarationSchema.shape.unitsPerPack.refine(
  (v) =>
    packingProfileDeclarationSchema.shape.unitsPerPack.safeParse(v).success &&
    quantityUnits4(v) > 0n,
  'Units per pack must be positive.',
);
const canonicalProfile = packingProfileDeclarationSchema.safeExtend({
  unitsPerPack: positiveUnits,
});

// Convert decimal text using integer arithmetic: no float multiplication/rounding.
const decimal = z
  .union([z.string(), z.number().finite()])
  .transform(String)
  .pipe(
    z
      .string()
      .trim()
      .max(24)
      .regex(/^(?:0|[1-9]\d*)(?:\.\d{1,6})?$/),
  );
function canonicalInteger(value: string, multiplier: bigint): number | null {
  const [whole, fraction = ''] = value.split('.');
  const denominator = 10n ** BigInt(fraction.length);
  const numerator =
    (BigInt(whole!) * denominator + BigInt(fraction || '0')) * multiplier;
  if (
    numerator <= 0n ||
    numerator % denominator !== 0n ||
    numerator / denominator > BigInt(Number.MAX_SAFE_INTEGER)
  )
    return null;
  return Number(numerator / denominator);
}
const declaredUnits = z
  .strictObject({
    unitsPerPack: positiveUnits,
    packageType: packingProfileDeclarationSchema.shape.packageType,
    stackable: z.boolean(),
    length: decimal,
    width: decimal,
    height: decimal,
    dimensionUnit: z.enum(['mm', 'cm', 'm']),
    grossWeight: decimal,
    weightUnit: z.enum(['g', 'kg']),
    maxStackHeight: decimal.optional(),
  })
  .transform((value, ctx) => {
    const dimensions = { mm: 1n, cm: 10n, m: 1000n }[value.dimensionUnit];
    const lengthMm = canonicalInteger(value.length, dimensions),
      widthMm = canonicalInteger(value.width, dimensions),
      heightMm = canonicalInteger(value.height, dimensions),
      grossWeightGrams = canonicalInteger(
        value.grossWeight,
        value.weightUnit === 'kg' ? 1000n : 1n,
      ),
      maxStackHeightMm =
        value.maxStackHeight === undefined
          ? undefined
          : canonicalInteger(value.maxStackHeight, dimensions);
    if (
      lengthMm === null ||
      widthMm === null ||
      heightMm === null ||
      grossWeightGrams === null ||
      maxStackHeightMm === null
    ) {
      ctx.addIssue({
        code: 'custom',
        message:
          'Use positive measurements exactly representable as whole millimetres and grams; no rounding is applied.',
      });
      return z.NEVER;
    }
    return {
      unitsPerPack: value.unitsPerPack,
      packageType: value.packageType,
      stackable: value.stackable,
      lengthMm,
      widthMm,
      heightMm,
      grossWeightGrams,
      ...(maxStackHeightMm === undefined ? {} : { maxStackHeightMm }),
    };
  })
  .pipe(canonicalProfile);

/** Legacy canonical declarations or explicit unit declarations, never mixed. */
export const packingProfileInputSchema = z.union([
  canonicalProfile.strict(),
  declaredUnits,
]);
