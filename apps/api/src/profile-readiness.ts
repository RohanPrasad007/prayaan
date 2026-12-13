import type { PoolClient } from 'pg';
import { z } from 'zod';
import { ApiError } from './errors.js';
import {
  calculatePackingPlan,
  packingLineSchema,
  quantityUnits4,
} from './packing-plan.js';
import type { profileConsignmentReadySchema } from './routes/consignment-ready-schema.js';

const snapshotLine = packingLineSchema.extend({
  orderItemId: z.uuid(),
  profileId: z.uuid(),
  profileVersion: z.number().int().positive(),
  saleUnitCode: z.string().min(1),
  source: z.string().optional(),
});
export async function profileReadiness(
  client: PoolClient,
  cargo: {
    id: string;
    packing_version: number | null;
    order_id: string;
    seller_business_id: string;
  },
  input: z.infer<typeof profileConsignmentReadySchema>,
) {
  if (cargo.packing_version !== input.expectedPackingVersion)
    throw new ApiError(
      409,
      'STALE_PACKING',
      'Packing changed. Refresh and review its current version before confirming.',
    );
  const saved = await client.query(
    'select * from app.consignment_packing_versions where consignment_id=$1 and version=$2',
    [cargo.id, cargo.packing_version],
  );
  const parsed = z
    .array(snapshotLine)
    .min(1)
    .max(100)
    .safeParse(saved.rows[0]?.lines);
  if (!parsed.success)
    throw new ApiError(
      409,
      'PACKING_DECLARATION_REQUIRED',
      'Save a complete shipment packing declaration before confirming readiness.',
    );
  const items = await client.query(
    'select id,quantity,unit_code from app.order_items where order_id=$1 and seller_business_id=$2 order by id',
    [cargo.order_id, cargo.seller_business_id],
  );
  const covered = new Map<string, bigint>();
  for (const line of parsed.data) {
    const item = items.rows.find((row) => row.id === line.orderItemId);
    if (!item || item.unit_code !== line.saleUnitCode)
      throw new ApiError(
        409,
        'PACKING_ITEMS_CHANGED',
        'Packing no longer matches the booked products/sale units. Refresh and correct packing.',
      );
    const profile = await client.query(
      `select p.seller_business_id,p.sale_unit_code,p.archived_at,v.* from app.seller_packing_profiles p join app.seller_packing_profile_versions v on v.profile_id=p.id where p.id=$1 and v.version=$2 for share of p`,
      [line.profileId, line.profileVersion],
    );
    const original = profile.rows[0];
    if (
      !original ||
      original.archived_at ||
      original.seller_business_id !== cargo.seller_business_id ||
      original.sale_unit_code !== line.saleUnitCode
    )
      throw new ApiError(
        409,
        'PACKING_PROFILE_UNAVAILABLE',
        'The saved profile version is missing, archived or not owned by this Seller with the booked sale unit. Correct shipment packing; no replacement is selected automatically.',
      );
    if (
      line.source !== 'SHIPMENT_SPECIFIC' &&
      (quantityUnits4(line.unitsPerPack) !==
        quantityUnits4(String(original.units_per_pack)) ||
        line.lengthMm !== original.length_mm ||
        line.widthMm !== original.width_mm ||
        line.heightMm !== original.height_mm ||
        line.grossWeightGrams !== original.gross_weight_grams ||
        line.stackable !== original.stackable ||
        line.packageType !== original.package_type)
    )
      throw new ApiError(
        409,
        'PACKING_SNAPSHOT_CHANGED',
        'Saved packing does not match its immutable profile version. Correct the declaration before readiness.',
      );
    covered.set(
      line.orderItemId,
      (covered.get(line.orderItemId) ?? 0n) + quantityUnits4(line.quantity),
    );
  }
  if (
    !items.rows.length ||
    items.rows.some(
      (item) => covered.get(item.id) !== quantityUnits4(String(item.quantity)),
    )
  )
    throw new ApiError(
      409,
      'PACKING_QUANTITY_MISMATCH',
      'Packing must cover the exact booked commercial quantities.',
    );
  const plan = calculatePackingPlan(parsed.data);
  return {
    weightKg: Number(plan.grossWeightKgUpperBound),
    volumeM3: Number(plan.volumeM3),
    packageCount: plan.packageCount,
    packageEquivalent: null,
    maxPackageLengthM:
      Math.max(
        ...parsed.data.flatMap((line) => [
          line.lengthMm,
          line.widthMm,
          line.heightMm,
        ]),
      ) / 1000,
    requiredBodyType: input.requiredBodyType,
    requiresRefrigeration: input.requiresRefrigeration,
    isHazmat: input.isHazmat,
    source: parsed.data.some((line) => line.source === 'SHIPMENT_SPECIFIC')
      ? 'SELLER_SHIPMENT_PACKING_CONFIRMED'
      : 'SELLER_PROFILE_CONFIRMED',
    plan,
  };
}
export const isProfileAllowance = (source: unknown) =>
  source === 'SELLER_PROFILE_CONFIRMED' ||
  source === 'SELLER_SHIPMENT_PACKING_CONFIRMED';
