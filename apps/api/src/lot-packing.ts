import { z } from 'zod';
import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';
export const lotPackingLinksSchema = z
  .array(
    z.strictObject({
      profileId: z.uuid(),
      profileVersion: z.number().int().positive(),
      isDefault: z.boolean(),
    }),
  )
  .min(1, 'Select at least one packing profile.')
  .max(20)
  .superRefine((links, ctx) => {
    if (links.filter((l) => l.isDefault).length !== 1)
      ctx.addIssue({
        code: 'custom',
        message: 'Choose exactly one default packing profile.',
      });
    if (new Set(links.map((l) => l.profileId)).size !== links.length)
      ctx.addIssue({
        code: 'custom',
        message: 'A profile may be linked only once.',
      });
  });
export const updateLotPackingSchema = z.strictObject({
  expectedVersion: z.number().int().positive(),
  packingProfiles: lotPackingLinksSchema,
});
export async function replaceLotPacking(
  client: PoolClient,
  lot: { id: string; seller_business_id: string; unit_code: string },
  links: z.infer<typeof lotPackingLinksSchema>,
  actorId: string,
) {
  const ids = links.map((l) => l.profileId).sort();
  // Caller holds the listing row lock. An unchanged historical link may remain
  // pinned; only newly selected/revised bindings must use the current version.
  const previous = await client.query(
    'select profile_id,profile_version from app.lot_packing_profiles where lot_id=$1',
    [lot.id],
  );
  const profiles = await client.query(
    `select id,current_version,sale_unit_code,seller_business_id from app.seller_packing_profiles where id=any($1::uuid[]) and archived_at is null order by id for share`,
    [ids],
  );
  for (const link of links) {
    const p = profiles.rows.find((p) => p.id === link.profileId);
    if (
      !p ||
      p.seller_business_id !== lot.seller_business_id ||
      p.sale_unit_code !== lot.unit_code ||
      (p.current_version !== link.profileVersion &&
        !previous.rows.some(
          (old) =>
            old.profile_id === link.profileId &&
            old.profile_version === link.profileVersion,
        ))
    )
      throw new ApiError(
        409,
        'PACKING_PROFILE_UNAVAILABLE',
        'Choose a current, active packing profile belonging to this seller and sale unit',
      );
  }
  await client.query('delete from app.lot_packing_profiles where lot_id=$1', [
    lot.id,
  ]);
  for (const link of links)
    await client.query(
      `insert into app.lot_packing_profiles(lot_id,seller_business_id,sale_unit_code,profile_id,profile_version,is_default,linked_by)values($1,$2,$3,$4,$5,$6,$7)`,
      [
        lot.id,
        lot.seller_business_id,
        lot.unit_code,
        link.profileId,
        link.profileVersion,
        link.isDefault,
        actorId,
      ],
    );
}
export async function initializeLotPacking(
  client: PoolClient,
  consignmentId: string,
) {
  try {
    return (
      await client.query('select app.initialize_lot_packing($1) as plan', [
        consignmentId,
      ])
    ).rows[0].plan;
  } catch (error) {
    const e = error as { code?: string; message?: string };
    if (
      e.code === 'P0001' &&
      [
        'LISTING_PACKING_REQUIRED',
        'PACKING_PLAN_TOO_LARGE',
        'ORDER_ITEMS_MISSING',
        'PACKING_ALREADY_INITIALIZED',
        'PACKING_PLAN_LOCKED',
      ].includes(e.message ?? '')
    )
      throw new ApiError(
        409,
        e.message!,
        e.message === 'LISTING_PACKING_REQUIRED'
          ? 'Each listing needs an active, matching default packing profile before checkout'
          : 'The booked packing declaration is unavailable or exceeds planning limits',
      );
    throw error;
  }
}
