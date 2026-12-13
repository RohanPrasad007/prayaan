import { config } from '../config.js';
import { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  queryBusinessId,
  requireBusiness,
} from '../http.js';
import {
  createPackingProfileSchema,
  updatePackingProfileSchema,
} from './packing-profile-schema.js';

const router = Router();
const uuid = z.uuid();

function uniqueProfileError(error: unknown): never {
  if ((error as { code?: string })?.code === '23505')
    throw new ApiError(
      409,
      'PACKING_PROFILE_EXISTS',
      'An active profile already uses this name',
    );
  throw error;
}

router.get(
  '/packing/profiles',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = queryBusinessId(request);
    await requireBusiness(actor, businessId, 'SELLER');
    const result = await pool.query(
      `select p.id,p.seller_business_id,p.sale_unit_code,p.name,p.current_version,
       p.created_at,p.updated_at,v.package_type,v.units_per_pack,v.length_mm,
       v.width_mm,v.height_mm,v.gross_weight_grams,v.stackable,v.max_stack_height_mm
     from app.seller_packing_profiles p
     join app.seller_packing_profile_versions v
       on v.profile_id=p.id and v.version=p.current_version
     where p.seller_business_id=$1 and p.archived_at is null
     order by p.created_at desc,p.id desc limit 100`,
      [businessId],
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: result.rows });
  }),
);

router.post(
  '/packing/profiles',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(createPackingProfileSchema, request.body);
    await requireBusiness(actor, input.sellerBusinessId, 'SELLER');
    let created;
    try {
      created = await transaction(async (client) => {
        const unit = await client.query(
          'select code from app.units where code=$1',
          [input.saleUnitCode],
        );
        if (!unit.rowCount)
          throw new ApiError(
            400,
            'INVALID_SALE_UNIT',
            `Sale unit is not in the ${config.APP_NAME} reference catalogue`,
          );
        const profile = await client.query(
          `insert into app.seller_packing_profiles
          (seller_business_id,sale_unit_code,name,created_by)
         values ($1,$2,$3,$4) returning *`,
          [
            input.sellerBusinessId,
            input.saleUnitCode,
            input.name,
            actor.userId,
          ],
        );
        const version = await client.query(
          `insert into app.seller_packing_profile_versions
          (profile_id,version,package_type,units_per_pack,length_mm,width_mm,height_mm,
           gross_weight_grams,stackable,max_stack_height_mm,created_by)
         values ($1,1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning *`,
          [
            profile.rows[0].id,
            input.declaration.packageType,
            input.declaration.unitsPerPack,
            input.declaration.lengthMm,
            input.declaration.widthMm,
            input.declaration.heightMm,
            input.declaration.grossWeightGrams,
            input.declaration.stackable,
            input.declaration.maxStackHeightMm ?? null,
            actor.userId,
          ],
        );
        return { ...profile.rows[0], declaration: version.rows[0] };
      });
    } catch (error) {
      uniqueProfileError(error);
    }
    response.setHeader('Cache-Control', 'private, no-store');
    response.status(201).json({ data: created });
  }),
);

router.put(
  '/packing/profiles/:profileId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const profileId = parse(uuid, request.params.profileId);
    const input = parse(updatePackingProfileSchema, request.body);
    let changed;
    try {
      changed = await transaction(async (client) => {
        const found = await client.query(
          'select * from app.seller_packing_profiles where id=$1 for update',
          [profileId],
        );
        const current = found.rows[0];
        if (!current)
          throw new ApiError(404, 'NOT_FOUND', 'Packing profile not found');
        await requireBusiness(
          actor,
          current.seller_business_id,
          'SELLER',
          false,
          client,
        );
        if (current.archived_at)
          throw new ApiError(
            409,
            'PACKING_PROFILE_ARCHIVED',
            'Archived profile cannot be changed',
          );
        if (current.current_version !== input.expectedVersion)
          throw new ApiError(
            409,
            'STALE_PACKING_PROFILE',
            'Profile changed; refresh before editing',
          );
        const nextVersion = current.current_version + 1;
        const version = await client.query(
          `insert into app.seller_packing_profile_versions
          (profile_id,version,package_type,units_per_pack,length_mm,width_mm,height_mm,
           gross_weight_grams,stackable,max_stack_height_mm,created_by)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning *`,
          [
            profileId,
            nextVersion,
            input.declaration.packageType,
            input.declaration.unitsPerPack,
            input.declaration.lengthMm,
            input.declaration.widthMm,
            input.declaration.heightMm,
            input.declaration.grossWeightGrams,
            input.declaration.stackable,
            input.declaration.maxStackHeightMm ?? null,
            actor.userId,
          ],
        );
        const profile = await client.query(
          `update app.seller_packing_profiles set name=$2,current_version=$3,updated_at=now()
         where id=$1 returning *`,
          [profileId, input.name ?? current.name, nextVersion],
        );
        return { ...profile.rows[0], declaration: version.rows[0] };
      });
    } catch (error) {
      uniqueProfileError(error);
    }
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: changed });
  }),
);

router.delete(
  '/packing/profiles/:profileId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const profileId = parse(uuid, request.params.profileId);
    const found = await pool.query(
      'select seller_business_id from app.seller_packing_profiles where id=$1',
      [profileId],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Packing profile not found');
    await requireBusiness(actor, found.rows[0].seller_business_id, 'SELLER');
    const archived = await pool.query(
      'update app.seller_packing_profiles set archived_at=coalesce(archived_at,now()),updated_at=now() where id=$1 returning id',
      [profileId],
    );
    if (!archived.rowCount)
      throw new ApiError(
        409,
        'PACKING_PROFILE_UNAVAILABLE',
        'Packing profile changed before archiving',
      );
    response.status(204).send();
  }),
);

export default router;
