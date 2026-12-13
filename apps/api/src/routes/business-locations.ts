import { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import { ApiError, type AuthedRequest, asyncRoute, parse, requireBusiness } from '../http.js';
import { optionallyIdempotent } from '../idempotency.js';
import { confirmBusinessLocationSchema, createBusinessLocationSchema,
  reviseBusinessLocationSchema } from './business-location-schema.js';

const router = Router();
const uuid = z.uuid();
const columns = `label,city,state,district,locality,pin_code,address_line,building,gate,landmark,instructions,
  latitude,longitude,source,precision,confirmation_status,created_by`;

function fields(input: z.infer<typeof createBusinessLocationSchema> | z.infer<typeof reviseBusinessLocationSchema>) {
  return [input.label,input.city,input.state ?? null,input.district ?? null,input.locality ?? null,
    input.pinCode ?? null,input.addressLine ?? null,input.building ?? null,input.gate ?? null,
    input.landmark ?? null,input.instructions ?? null,input.latitude ?? null,input.longitude ?? null,
    input.latitude == null ? 'MANUAL_TEXT' : 'MANUAL_PIN',
    input.latitude == null ? 'UNKNOWN' : 'GATE','UNCONFIRMED'];
}

router.get('/businesses/:businessId/locations', asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const businessId = parse(uuid, request.params.businessId);
  await requireBusiness(actor, businessId);
  const result = await pool.query(
    `select l.id,l.business_id,l.kind,l.current_version,l.created_at,v.*
     from app.business_locations l join app.business_location_versions v
       on v.location_id=l.id and v.version=l.current_version
     where l.business_id=$1 and l.archived_at is null order by l.created_at desc,l.id desc limit 100`,
    [businessId]);
  response.setHeader('Cache-Control', 'private, no-store');
  response.json({ data: result.rows });
}));

router.get('/businesses/:businessId/locations/:locationId/versions', asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const businessId = parse(uuid, request.params.businessId);
  const locationId = parse(uuid, request.params.locationId);
  await requireBusiness(actor, businessId);
  const location = await pool.query(
    'select id,current_version from app.business_locations where id=$1 and business_id=$2', [locationId, businessId]);
  if (!location.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Location not found');
  const versions = await pool.query(
    'select * from app.business_location_versions where location_id=$1 order by version desc', [locationId]);
  response.setHeader('Cache-Control', 'private, no-store');
  response.json({ data: versions.rows, currentVersion: location.rows[0].current_version });
}));

router.post('/businesses/:businessId/locations', optionallyIdempotent('CREATE_BUSINESS_LOCATION'), asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const businessId = parse(uuid, request.params.businessId);
  const input = parse(createBusinessLocationSchema, request.body);
  await requireBusiness(actor, businessId, undefined, true);
  const location = await transaction(async (client) => {
    const parent = await client.query(
      'insert into app.business_locations (business_id,kind,created_by) values ($1,$2,$3) returning *',
      [businessId, input.kind, actor.userId]);
    const id = parent.rows[0].id as string;
    const version = await client.query(
      `insert into app.business_location_versions (location_id,version,${columns})
       values ($1,1,${Array.from({ length: 17 }, (_, i) => `$${i + 2}`).join(',')}) returning *`,
      [id, ...fields(input), actor.userId]);
    return { ...parent.rows[0], location: version.rows[0] };
  });
  response.setHeader('Cache-Control', 'private, no-store');
  response.status(201).json({ data: location, notice: 'Unconfirmed draft. Confirm the exact operational pin before dispatch.' });
}));

router.patch('/businesses/:businessId/locations/:locationId', asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const businessId = parse(uuid, request.params.businessId);
  const locationId = parse(uuid, request.params.locationId);
  const input = parse(reviseBusinessLocationSchema, request.body);
  await requireBusiness(actor, businessId, undefined, true);
  const next = await transaction(async (client) => {
    const current = await client.query(
      `select * from app.business_locations where id=$1 and business_id=$2 and archived_at is null for update`,
      [locationId, businessId]);
    if (!current.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Location not found');
    if (current.rows[0].current_version !== input.expectedVersion) {
      throw new ApiError(409, 'STALE_LOCATION_VERSION', 'Reload the location before revising it');
    }
    const version = input.expectedVersion + 1;
    const inserted = await client.query(
      `insert into app.business_location_versions (location_id,version,${columns})
       values ($1,$2,${Array.from({ length: 17 }, (_, i) => `$${i + 3}`).join(',')}) returning *`,
      [locationId, version, ...fields(input), actor.userId]);
    await client.query('update app.business_locations set current_version=$2 where id=$1', [locationId, version]);
    return inserted.rows[0];
  });
  response.setHeader('Cache-Control', 'private, no-store');
  response.json({ data: next, notice: 'New unconfirmed version. Existing booking snapshots do not change.' });
}));

router.post('/businesses/:businessId/locations/:locationId/confirm', optionallyIdempotent('CONFIRM_BUSINESS_LOCATION'), asyncRoute(async (request, response) => {
  const actor = (request as AuthedRequest).actor;
  const businessId = parse(uuid, request.params.businessId);
  const locationId = parse(uuid, request.params.locationId);
  const input = parse(confirmBusinessLocationSchema, request.body);
  await requireBusiness(actor, businessId, undefined, true);
  const confirmed = await transaction(async (client) => {
    const parent = await client.query(
      `select * from app.business_locations where id=$1 and business_id=$2 and archived_at is null for update`,
      [locationId, businessId]);
    if (!parent.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Location not found');
    if (parent.rows[0].current_version !== input.expectedVersion) {
      throw new ApiError(409, 'STALE_LOCATION_VERSION', 'Reload the location before confirming it');
    }
    const current = await client.query(
      'select * from app.business_location_versions where location_id=$1 and version=$2',
      [locationId, input.expectedVersion]);
    const row = current.rows[0];
    if (!row?.latitude || !row?.longitude) {
      throw new ApiError(409, 'PIN_REQUIRED', 'Choose the exact operational pin before confirmation');
    }
    if (row.confirmation_status === 'USER_CONFIRMED') return row;
    const version = input.expectedVersion + 1;
    const result = await client.query(
      `insert into app.business_location_versions
        (location_id,version,label,city,state,district,locality,pin_code,address_line,building,gate,
         landmark,instructions,latitude,longitude,source,place_id,precision,confirmation_status,
         created_by,confirmed_by,confirmed_at)
       select location_id,$3,label,city,state,district,locality,pin_code,address_line,building,gate,
         landmark,instructions,latitude,longitude,source,place_id,precision,'USER_CONFIRMED',
         $4,$4,now() from app.business_location_versions where location_id=$1 and version=$2 returning *`,
      [locationId, input.expectedVersion, version, actor.userId]);
    await client.query('update app.business_locations set current_version=$2 where id=$1', [locationId, version]);
    return result.rows[0];
  });
  response.setHeader('Cache-Control', 'private, no-store');
  response.json({ data: confirmed, notice: 'Pin confirmed by the business user; not independently verified by a geocoder.' });
}));

export default router;
