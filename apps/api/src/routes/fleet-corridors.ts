import { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  asyncRoute,
  parse,
  queryBusinessId,
  requireBusiness,
  type AuthedRequest,
} from '../http.js';
import { bookingLocationSnapshot } from '../operational-location-snapshot.js';
import { addressCoordinate, roadRoute } from '../road-routing.js';
import {
  createFleetCorridorSchema,
  reviseFleetCorridorSchema,
} from './fleet-corridor-schema.js';
const router = Router();
const uuid = z.uuid();
const columns = `fc.*,a.current_version as origin_current_version,b.current_version as destination_current_version`;
const joins = `from app.fleet_service_corridors fc left join app.business_locations a on a.id=fc.origin_location_id
  left join app.business_locations b on b.id=fc.destination_location_id`;
async function corridorWrite<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === '23505'
    )
      throw new ApiError(
        409,
        'CORRIDOR_EXISTS',
        'This directed gate pair already exists. Refresh and edit its current version.',
      );
    throw error;
  }
}
router.get(
  '/fleet/corridors',
  asyncRoute(async (request, response) => {
    const businessId = queryBusinessId(request);
    await requireBusiness(
      (request as AuthedRequest).actor,
      businessId,
      'FLEET_OPERATOR',
    );
    const result = await pool.query(
      `select ${columns} ${joins} where fc.fleet_business_id=$1 order by fc.created_at,fc.id limit 200`,
      [businessId],
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: result.rows });
  }),
);
router.post(
  '/fleet/corridors',
  asyncRoute(async (request, response) => {
    const input = parse(createFleetCorridorSchema, request.body);
    await requireBusiness(
      (request as AuthedRequest).actor,
      input.fleetBusinessId,
      'FLEET_OPERATOR',
      true,
    );
    const data = await corridorWrite(() =>
      transaction(async (client) => {
        if ('origin' in input) {
          const origin = (await bookingLocationSnapshot(
            client,
            input.fleetBusinessId,
            'OPERATING_BASE',
            input.origin,
          )) as Record<string, unknown>;
          const destination = (await bookingLocationSnapshot(
            client,
            input.fleetBusinessId,
            'OPERATING_BASE',
            input.destination,
          )) as Record<string, unknown>;
          const saved = await client.query(
            `insert into app.fleet_service_corridors(fleet_business_id,origin_city,destination_city,
        origin_location_id,origin_location_version,destination_location_id,destination_location_version,origin_location,destination_location,origin_geog,destination_geog,radius_m)
        values($1,$2,$3,$4,$5,$6,$7,$8,$9,app.address_geog($8::jsonb),app.address_geog($9::jsonb),$10) returning *`,
            [
              input.fleetBusinessId,
              String(origin.city).toLowerCase().trim(),
              String(destination.city).toLowerCase().trim(),
              input.origin.locationId,
              input.origin.version,
              input.destination.locationId,
              input.destination.version,
              JSON.stringify(origin),
              JSON.stringify(destination),
              input.radiusM,
            ],
          );
          return saved.rows[0];
        }
        const saved = await client.query(
          `insert into app.fleet_service_corridors(fleet_business_id,origin_city,destination_city,origin_geog,destination_geog,radius_m)
      values($1,$2,$3,app.address_geog($4::jsonb),app.address_geog($5::jsonb),$6)
      on conflict(fleet_business_id,origin_city,destination_city) where origin_location_id is null
      do update set origin_geog=excluded.origin_geog,destination_geog=excluded.destination_geog,radius_m=excluded.radius_m,version=app.fleet_service_corridors.version+1 returning *`,
          [
            input.fleetBusinessId,
            input.originCity,
            input.destinationCity,
            JSON.stringify(input.originCoordinate ?? {}),
            JSON.stringify(input.destinationCoordinate ?? {}),
            input.radiusM,
          ],
        );
        return saved.rows[0];
      }),
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.status(201).json({ data });
  }),
);
router.patch(
  '/fleet/corridors/:corridorId',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.corridorId),
      input = parse(reviseFleetCorridorSchema, request.body);
    await requireBusiness(
      (request as AuthedRequest).actor,
      input.fleetBusinessId,
      'FLEET_OPERATOR',
      true,
    );
    const data = await corridorWrite(() =>
      transaction(async (client) => {
        const found = await client.query(
          'select id,version from app.fleet_service_corridors where id=$1 and fleet_business_id=$2 for update',
          [id, input.fleetBusinessId],
        );
        if (!found.rows[0])
          throw new ApiError(404, 'NOT_FOUND', 'Corridor not found');
        if (found.rows[0].version !== input.expectedVersion)
          throw new ApiError(
            409,
            'STALE_CORRIDOR',
            'Refresh the corridor before changing it',
          );
        const origin = (await bookingLocationSnapshot(
          client,
          input.fleetBusinessId,
          'OPERATING_BASE',
          input.origin,
        )) as Record<string, unknown>;
        const destination = (await bookingLocationSnapshot(
          client,
          input.fleetBusinessId,
          'OPERATING_BASE',
          input.destination,
        )) as Record<string, unknown>;
        const saved = await client.query(
          `update app.fleet_service_corridors set origin_city=$3,destination_city=$4,
      origin_location_id=$5,origin_location_version=$6,destination_location_id=$7,destination_location_version=$8,
      origin_location=$9,destination_location=$10,origin_geog=app.address_geog($9::jsonb),destination_geog=app.address_geog($10::jsonb),radius_m=$11,version=version+1
      where id=$1 and fleet_business_id=$2 returning *`,
          [
            id,
            input.fleetBusinessId,
            String(origin.city).toLowerCase().trim(),
            String(destination.city).toLowerCase().trim(),
            input.origin.locationId,
            input.origin.version,
            input.destination.locationId,
            input.destination.version,
            JSON.stringify(origin),
            JSON.stringify(destination),
            input.radiusM,
          ],
        );
        return saved.rows[0];
      }),
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data });
  }),
);
router.delete(
  '/fleet/corridors/:corridorId',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.corridorId),
      businessId = queryBusinessId(request);
    const expectedVersion = parse(
      z.coerce.number().int().positive(),
      request.query.expectedVersion,
    );
    await requireBusiness(
      (request as AuthedRequest).actor,
      businessId,
      'FLEET_OPERATOR',
      true,
    );
    const result = await pool.query(
      'delete from app.fleet_service_corridors where id=$1 and fleet_business_id=$2 and version=$3 returning id',
      [id, businessId, expectedVersion],
    );
    if (!result.rowCount)
      throw new ApiError(
        409,
        'STALE_CORRIDOR',
        'Corridor changed or is no longer available in this business',
      );
    response.status(204).send();
  }),
);
router.get(
  '/fleet/corridors/:corridorId/road-route',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.corridorId),
      businessId = queryBusinessId(request);
    await requireBusiness(
      (request as AuthedRequest).actor,
      businessId,
      'FLEET_OPERATOR',
    );
    const found = await pool.query(
      'select * from app.fleet_service_corridors where id=$1 and fleet_business_id=$2',
      [id, businessId],
    );
    const c = found.rows[0];
    if (!c) throw new ApiError(404, 'NOT_FOUND', 'Corridor not found');
    response.setHeader('Cache-Control', 'private, no-store');
    const origin = addressCoordinate(c.origin_location),
      destination = addressCoordinate(c.destination_location);
    if (!origin || !destination) {
      response.json({
        data: {
          status: 'UNAVAILABLE',
          reason: 'CONFIRMED_BASES_REQUIRED',
          corridorId: id,
          corridorVersion: c.version,
        },
      });
      return;
    }
    let route;
    try {
      route = await roadRoute(origin, destination);
    } catch {
      route = null;
    }
    const current = await pool.query(
      'select version from app.fleet_service_corridors where id=$1 and fleet_business_id=$2',
      [id, businessId],
    );
    if (current.rows[0]?.version !== c.version)
      throw new ApiError(
        409,
        'STALE_CORRIDOR',
        'Corridor changed while calculating road geometry',
      );
    response.json({
      data: route
        ? {
            status: 'AVAILABLE',
            corridorId: id,
            corridorVersion: c.version,
            ...route,
            notice:
              'Directed car-profile road estimate, not truck certification or coverage radius. Geoapify/ORS and OpenStreetMap attribution applies.',
          }
        : {
            status: 'UNAVAILABLE',
            reason: 'PROVIDER_UNAVAILABLE',
            corridorId: id,
            corridorVersion: c.version,
          },
    });
  }),
);
export default router;
