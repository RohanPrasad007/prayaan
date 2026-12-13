import { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from '../http.js';
import {
  calculatePackingPlan,
  quantityUnits4,
  type PackingLine,
} from '../packing-plan.js';
import { declareConsignmentPackingSchema } from './consignment-packing-schema.js';

const router = Router();
const uuid = z.uuid();

router.get(
  '/consignments/:consignmentId/packing-plan',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.consignmentId);
    // Consignment RLS limits this read to its participating businesses and trip actors.
    const found = await pool.query(
      'select id,packing_version from app.consignments where id=$1',
      [id],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
    const version = found.rows[0].packing_version;
    if (!version) {
      response.setHeader('Cache-Control', 'private, no-store');
      response.json({
        data: { consignmentId: id, status: 'MISSING_SELLER_DECLARATION' },
      });
      return;
    }
    const plan = await pool.query(
      'select * from app.consignment_packing_versions where consignment_id=$1 and version=$2',
      [id, version],
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        consignmentId: id,
        status: 'SELLER_DECLARED_PLANNING',
        ...plan.rows[0],
        finalPackedMeasurementRequired: false,
        sellerConfirmationRequired: true,
      },
    });
  }),
);

router.put(
  '/consignments/:consignmentId/packing-plan',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.consignmentId);
    const input = parse(declareConsignmentPackingSchema, request.body);
    const result = await transaction(async (client) => {
      const visible = await client.query(
        'select seller_business_id from app.consignments where id=$1',
        [id],
      );
      if (!visible.rows[0])
        throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
      await requireBusiness(
        actor,
        visible.rows[0].seller_business_id,
        'SELLER',
        true,
        client,
      );
      // Fleet claim locks request -> cargo. Match that ordering before changing
      // the declaration so a simultaneous claim cannot deadlock or bind old cargo.
      const requestState = await client.query(
        'select app.lock_seller_transport_request_status($1) as status',
        [id],
      );
      const found = await client.query(
        'select id,order_id,seller_business_id,status,is_cargo_ready,version,packing_version from app.consignments where id=$1 for update',
        [id],
      );
      const cargo = found.rows[0];
      if (!cargo) throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
      await requireBusiness(
        actor,
        cargo.seller_business_id,
        'SELLER',
        true,
        client,
      );
      if (cargo.status !== 'PENDING' || cargo.is_cargo_ready)
        throw new ApiError(
          409,
          'PACKING_PLAN_LOCKED',
          'Dispatch must replan assigned or ready cargo',
        );
      if (cargo.version !== input.expectedConsignmentVersion)
        throw new ApiError(
          409,
          'STALE_CONSIGNMENT',
          'Consignment changed; refresh packing before saving',
        );

      if (
        requestState.rows[0]?.status &&
        requestState.rows[0].status !== 'OPEN'
      )
        throw new ApiError(
          409,
          'PACKING_PLAN_LOCKED',
          'Accepted or closed transport requests require dispatch replan',
        );

      const items = await client.query<{
        id: string;
        lot_id: string;
        quantity: string;
        unit_code: string;
      }>(
        `select id,lot_id,quantity,unit_code from app.order_items
       where order_id=$1 and seller_business_id=$2 order by id`,
        [cargo.order_id, cargo.seller_business_id],
      );
      if (!items.rows.length)
        throw new ApiError(
          409,
          'ORDER_ITEMS_MISSING',
          'No seller items belong to this consignment',
        );
      const byItem = new Map(items.rows.map((item) => [item.id, item]));
      await client.query(
        'select id from app.product_lots where id=any($1::uuid[]) order by id for share',
        [items.rows.map((item) => item.lot_id)],
      );
      const linked = await client.query(
        'select lot_id,profile_id,profile_version from app.lot_packing_profiles where lot_id=any($1::uuid[])',
        [items.rows.map((i) => i.lot_id)],
      );

      const profileIds = [
        ...new Set(input.lines.map((line) => line.profileId)),
      ];
      const profiles = await client.query<{
        id: string;
        seller_business_id: string;
        sale_unit_code: string;
        selected_version: number;
        package_type: string;
        units_per_pack: string;
        length_mm: number;
        width_mm: number;
        height_mm: number;
        gross_weight_grams: number;
        stackable: boolean;
        max_stack_height_mm: number | null;
      }>(
        `select p.id,p.seller_business_id,p.sale_unit_code,v.version as selected_version,
         v.package_type,v.units_per_pack,v.length_mm,v.width_mm,v.height_mm,
         v.gross_weight_grams,v.stackable,v.max_stack_height_mm
       from app.seller_packing_profiles p
       join app.seller_packing_profile_versions v
         on v.profile_id=p.id
       where p.id=any($1::uuid[]) and v.version=any($2::integer[]) and p.archived_at is null order by p.id,v.version for share of p`,
        [profileIds, input.lines.map((l) => l.profileVersion)],
      );
      const byProfile = new Map(
        profiles.rows.map((profile) => [
          `${profile.id}:${profile.selected_version}`,
          profile,
        ]),
      );
      const quantities = new Map<string, bigint>();
      const physicalLines: PackingLine[] = [];
      const snapshots = input.lines.map((line) => {
        const item = byItem.get(line.orderItemId);
        if (!item)
          throw new ApiError(
            400,
            'FOREIGN_ORDER_ITEM',
            'Packing line does not belong to this seller order',
          );
        const profile = byProfile.get(
          `${line.profileId}:${line.profileVersion}`,
        );
        if (
          !profile ||
          profile.seller_business_id !== cargo.seller_business_id ||
          !linked.rows.some(
            (link) =>
              link.lot_id === item.lot_id &&
              link.profile_id === line.profileId &&
              link.profile_version === line.profileVersion,
          ) ||
          profile.sale_unit_code !== item.unit_code
        )
          throw new ApiError(
            409,
            'PACKING_PROFILE_UNAVAILABLE',
            'Choose an active version linked to this listing with the order item sale unit',
          );
        quantities.set(
          item.id,
          (quantities.get(item.id) ?? 0n) + quantityUnits4(line.quantity),
        );
        const physical: PackingLine = line.shipmentDeclaration
          ? { quantity: line.quantity, ...line.shipmentDeclaration }
          : {
              quantity: line.quantity,
              unitsPerPack: profile.units_per_pack,
              lengthMm: profile.length_mm,
              widthMm: profile.width_mm,
              heightMm: profile.height_mm,
              grossWeightGrams: profile.gross_weight_grams,
              stackable: profile.stackable,
              packageType: profile.package_type,
            };
        physicalLines.push(physical);
        return {
          orderItemId: item.id,
          profileId: profile.id,
          profileVersion: profile.selected_version,
          saleUnitCode: item.unit_code,
          ...physical,
          maxStackHeightMm: line.shipmentDeclaration
            ? (line.shipmentDeclaration.maxStackHeightMm ?? null)
            : profile.max_stack_height_mm,
          source: line.shipmentDeclaration
            ? 'SHIPMENT_SPECIFIC'
            : 'PROFILE_VERSION',
        };
      });
      if (
        items.rows.some(
          (item) => quantities.get(item.id) !== quantityUnits4(item.quantity),
        )
      )
        throw new ApiError(
          409,
          'PACKING_QUANTITY_MISMATCH',
          'Packing lines must cover each seller order item exactly',
        );
      const plan = calculatePackingPlan(physicalLines);
      const nextVersion = Number(cargo.packing_version ?? 0) + 1;
      const saved = await client.query(
        `insert into app.consignment_packing_versions
        (consignment_id,version,lines,package_count,gross_weight_kg_upper_bound,
         volume_m3,non_stackable_floor_m2,has_partial_pack,declared_by)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`,
        [
          id,
          nextVersion,
          JSON.stringify(snapshots),
          plan.packageCount,
          plan.grossWeightKgUpperBound,
          plan.volumeM3,
          plan.nonStackableFloorM2,
          plan.hasPartialPack,
          actor.userId,
        ],
      );
      const updated = await client.query(
        `update app.consignments set packing_version=$2,weight_kg=$3,volume_m3=$4,
         package_count=$5,package_equivalent=null,
         cargo_measurement_source='SELLER_DECLARED_PLANNING',version=version+1
       where id=$1 returning version`,
        [
          id,
          nextVersion,
          plan.grossWeightKgUpperBound,
          plan.volumeM3,
          plan.packageCount,
        ],
      );
      return {
        ...saved.rows[0],
        consignmentVersion: updated.rows[0].version,
        status: 'SELLER_DECLARED_PLANNING',
        finalPackedMeasurementRequired: false,
      };
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: result });
  }),
);

export default router;
