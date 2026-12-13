import { completeMissingVehicleLength } from '../complete-vehicle-length.js';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { adminTransaction, authPool, pool, transaction } from '../db.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  queryBusinessId,
  requireBusiness,
} from '../http.js';
import { vehicleRegistrationError } from '../vehicle-registration-error.js';
import {
  createFleetVehicleSchema,
  completeVehicleLengthSchema,
  updateFleetVehicleSchema,
  fleetVehicleAvailabilitySchema,
} from './fleet-vehicle-schema.js';

const router = Router();
const uuid = z.uuid();
const e164 = z.string().regex(/^\+[1-9]\d{7,14}$/);
const hashCode = (code: string): string =>
  createHmac('sha256', config.DRIVER_ACTIVATION_PEPPER)
    .update(code)
    .digest('hex');
const matches = (actual: string, expected: string): boolean =>
  timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'));

router.post(
  '/vehicles',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(createFleetVehicleSchema, request.body);
    await requireBusiness(actor, input.ownerBusinessId, 'FLEET_OPERATOR', true);
    if (input.vehicleModelId) {
      const reference = await pool.query(
        `select 1 from app.vehicle_models m join app.vehicle_categories c on c.id=m.category_id
       where m.id=$1 and m.active and c.active`,
        [input.vehicleModelId],
      );
      if (!reference.rowCount)
        throw new ApiError(
          422,
          'INVALID_VEHICLE_MODEL',
          'Active vehicle model required',
        );
    }
    const result = await pool
      .query(
        `insert into app.vehicles (public_ref,owner_business_id,vehicle_model_id,registration_number,body_type,payload_kg,volume_m3,package_capacity,refrigerated,hazmat_permitted,max_cargo_length_m,body_type_code,fuel_type)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) returning *`,
        [
          `VEH-${crypto.randomUUID().slice(0, 12).toUpperCase()}`,
          input.ownerBusinessId,
          input.vehicleModelId ?? null,
          input.registrationNumber.toUpperCase(),
          input.bodyType,
          input.payloadKg,
          input.volumeM3,
          input.packageCapacity,
          input.refrigerated,
          input.hazmatPermitted,
          input.maxCargoLengthM ?? null,
          input.bodyTypeCode ?? null,
          input.fuelType ?? null,
        ],
      )
      .catch(vehicleRegistrationError);
    response.status(201).json({ data: result.rows[0] });
  }),
);

router.get(
  '/vehicles',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = queryBusinessId(request);
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR');
    const result = await pool.query(
      'select * from app.vehicles where owner_business_id=$1 and archived_at is null order by created_at desc',
      [businessId],
    );
    response.json({ data: result.rows });
  }),
);

router.get(
  '/vehicles/:vehicleId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.vehicleId);
    const result = await pool.query(
      'select * from app.vehicles where id=$1 and archived_at is null',
      [id],
    );
    if (!result.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Vehicle not found');
    await requireBusiness(
      actor,
      result.rows[0].owner_business_id,
      'FLEET_OPERATOR',
    );
    const review = await pool.query(
      'select app.manual_vehicle_ready($1) as ready, now() as checked_at',
      [id],
    );
    const assignmentState = await pool.query(
      `select count(*)::int as active_count,
        coalesce(bool_and(t.status in ('AWAITING_ACK','ACKNOWLEDGED')),false) as before_departure,
        exists(select 1 from app.load_events e join app.driver_assignments x on x.trip_id=e.trip_id
          where x.vehicle_id=$1 and x.status in ('PENDING_ACK','ACKNOWLEDGED')) as loading_recorded
       from app.driver_assignments a join app.trips t on t.id=a.trip_id
       where a.vehicle_id=$1 and a.status in ('PENDING_ACK','ACKNOWLEDGED')
         and t.status in ('AWAITING_ACK','ACKNOWLEDGED','IN_PROGRESS')`,
      [id],
    );
    const state = assignmentState.rows[0];
    if (
      !state ||
      !Number.isInteger(state.active_count) ||
      typeof state.before_departure !== 'boolean' ||
      typeof state.loading_recorded !== 'boolean'
    )
      throw new ApiError(
        503,
        'VEHICLE_EDIT_STATE_UNAVAILABLE',
        'Vehicle assignment status could not be confirmed. Refresh before editing.',
      );
    const manualReviewReady = review.rows[0]?.ready === true;
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        ...result.rows[0],
        specificationEditLocked: state.active_count > 0,
        missingLengthCompletionAvailable:
          result.rows[0].max_cargo_length_m === null &&
          state.active_count === 1 &&
          state.before_departure &&
          !state.loading_recorded,
        manualReviewReady,
        manualReviewCheckedAt: review.rows[0]?.checked_at,
        manualReviewBlockers: manualReviewReady
          ? []
          : ['CURRENT_INDEPENDENT_VEHICLE_REVIEW_REQUIRED'],
      },
    });
  }),
);

router.post(
  '/vehicles/:vehicleId/complete-cargo-length',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.vehicleId);
    const input = parse(completeVehicleLengthSchema, request.body);
    const found = await pool.query(
      'select owner_business_id from app.vehicles where id=$1 and archived_at is null',
      [id],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Vehicle not found');
    const businessId = found.rows[0].owner_business_id;
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR', true);
    const saved = await transaction((client) =>
      completeMissingVehicleLength(client, id, businessId, actor.userId, input),
    );
    response.json({ data: saved });
  }),
);

router.patch(
  '/vehicles/:vehicleId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.vehicleId);
    const input = parse(updateFleetVehicleSchema, request.body);
    const found = await pool.query(
      'select owner_business_id from app.vehicles where id=$1 and archived_at is null',
      [id],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Vehicle not found');
    await requireBusiness(
      actor,
      found.rows[0].owner_business_id,
      'FLEET_OPERATOR',
      true,
    );
    if (input.vehicleModelId) {
      const reference = await pool.query(
        `select 1 from app.vehicle_models m join app.vehicle_categories c on c.id=m.category_id
       where m.id=$1 and m.active and c.active`,
        [input.vehicleModelId],
      );
      if (!reference.rowCount)
        throw new ApiError(
          422,
          'INVALID_VEHICLE_MODEL',
          'Active vehicle model required',
        );
    }
    const active = await pool.query(
      `select 1 from app.driver_assignments a join app.trips t on t.id=a.trip_id
     where a.vehicle_id=$1 and a.status in ('PENDING_ACK','ACKNOWLEDGED')
       and t.status in ('AWAITING_ACK','ACKNOWLEDGED','IN_PROGRESS') limit 1`,
      [id],
    );
    if (active.rowCount)
      throw new ApiError(
        409,
        'VEHICLE_IN_USE',
        'Vehicle specifications cannot change during an active assignment',
      );
    // registrationNumber and ownerBusinessId are immutable by design.
    const updated = await pool.query(
      `update app.vehicles set body_type=coalesce($2,body_type), payload_kg=coalesce($3,payload_kg),
       volume_m3=coalesce($4,volume_m3), package_capacity=coalesce($5,package_capacity),
       vehicle_model_id=case when $6::boolean then $7::uuid else vehicle_model_id end,
       refrigerated=coalesce($8,refrigerated),hazmat_permitted=coalesce($9,hazmat_permitted),
       max_cargo_length_m=case when $10::boolean then $11::numeric else max_cargo_length_m end,
       body_type_code=case when $12::boolean then $13::text else body_type_code end,
       fuel_type=case when $14::boolean then $15::text else fuel_type end
     where id=$1 returning *`,
      [
        id,
        input.bodyType ?? null,
        input.payloadKg ?? null,
        input.volumeM3 ?? null,
        input.packageCapacity ?? null,
        input.vehicleModelId !== undefined,
        input.vehicleModelId ?? null,
        input.refrigerated ?? null,
        input.hazmatPermitted ?? null,
        input.maxCargoLengthM !== undefined,
        input.maxCargoLengthM ?? null,
        input.bodyTypeCode !== undefined,
        input.bodyTypeCode ?? null,
        input.fuelType !== undefined,
        input.fuelType ?? null,
      ],
    );
    response.json({ data: updated.rows[0] });
  }),
);

router.patch(
  '/vehicles/:vehicleId/availability',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.vehicleId);
    const input = parse(fleetVehicleAvailabilitySchema, request.body);
    const found = await pool.query(
      'select owner_business_id from app.vehicles where id=$1 and archived_at is null',
      [id],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Vehicle not found');
    await requireBusiness(
      actor,
      found.rows[0].owner_business_id,
      'FLEET_OPERATOR',
    );
    if (input.status !== 'AVAILABLE') {
      const active = await pool.query(
        `select 1 from app.driver_assignments a join app.trips t on t.id=a.trip_id
       where a.vehicle_id=$1 and a.status in ('PENDING_ACK','ACKNOWLEDGED')
         and t.status in ('AWAITING_ACK','ACKNOWLEDGED','IN_PROGRESS') limit 1`,
        [id],
      );
      if (active.rowCount)
        throw new ApiError(
          409,
          'BUSINESS_CONFLICT',
          'Vehicle is linked to an active trip',
        );
    }
    const updated = await pool.query(
      'update app.vehicles set status=$2 where id=$1 returning *',
      [id, input.status],
    );
    response.json({ data: updated.rows[0] });
  }),
);

router.delete(
  '/vehicles/:vehicleId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.vehicleId);
    const found = await pool.query(
      'select owner_business_id from app.vehicles where id=$1 and archived_at is null',
      [id],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Vehicle not found');
    await requireBusiness(
      actor,
      found.rows[0].owner_business_id,
      'FLEET_OPERATOR',
      true,
    );
    const active = await pool.query(
      `select 1 from app.driver_assignments a join app.trips t on t.id=a.trip_id
     where a.vehicle_id=$1 and a.status in ('PENDING_ACK','ACKNOWLEDGED')
       and t.status in ('AWAITING_ACK','ACKNOWLEDGED','IN_PROGRESS') limit 1`,
      [id],
    );
    if (active.rowCount)
      throw new ApiError(
        409,
        'BUSINESS_CONFLICT',
        'Vehicle is assigned to an active trip',
      );
    // Trip history is preserved; the vehicle leaves the roster instead of being deleted.
    const archived = await pool.query(
      "update app.vehicles set archived_at=now(),status='SUSPENDED' where id=$1 returning id,public_ref,status,archived_at",
      [id],
    );
    response.json({ data: archived.rows[0] });
  }),
);

// Retired: only the platform Admin workflow can decide.
router.post(
  '/vehicles/:vehicleId/demo-verification',
  asyncRoute(async () => {
    throw new ApiError(
      410,
      'ADMIN_VERIFICATION_REQUIRED',
      `Verification is managed in the ${config.APP_NAME} Admin website`,
    );
  }),
);

router.post(
  '/drivers',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(
      z.object({
        ownerBusinessId: uuid,
        fullName: z.string().trim().min(2).max(160),
        phoneNumber: e164,
        email: z
          .email()
          .transform((value) => value.toLowerCase())
          .optional(),
      }),
      request.body,
    );
    if (config.NODE_ENV === 'production' && !input.email)
      throw new ApiError(
        400,
        'DRIVER_EMAIL_REQUIRED',
        'Driver email is required for production login',
      );
    await requireBusiness(actor, input.ownerBusinessId, 'FLEET_OPERATOR', true);
    const driver = await pool.query(
      `insert into app.drivers (public_ref,owner_business_id,full_name,phone_e164,email)
     values ($1,$2,$3,$4,$5) returning *`,
      [
        `DRV-${crypto.randomUUID().slice(0, 12).toUpperCase()}`,
        input.ownerBusinessId,
        input.fullName,
        input.phoneNumber,
        input.email ?? null,
      ],
    );
    response.status(201).json({ data: driver.rows[0] });
  }),
);

router.get(
  '/drivers',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = queryBusinessId(request);
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR');
    const result = await pool.query(
      'select id,public_ref,full_name,phone_e164,email,status,kyc_status,duty_status,duty_status_updated_at,assigned_vehicle_id,created_at from app.drivers where owner_business_id=$1 and archived_at is null order by created_at desc',
      [businessId],
    );
    response.json({ data: result.rows });
  }),
);

const driverColumns =
  'id,public_ref,owner_business_id,full_name,phone_e164,email,status,duty_status,duty_status_updated_at,kyc_status,kyc_submitted_at,assigned_vehicle_id,created_at';

router.get(
  '/drivers/:driverId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.driverId);
    const result = await pool.query(
      `select ${driverColumns} from app.drivers where id=$1 and archived_at is null`,
      [id],
    );
    if (!result.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Driver not found');
    await requireBusiness(
      actor,
      result.rows[0].owner_business_id,
      'FLEET_OPERATOR',
    );
    const review = await pool.query(
      'select app.manual_driver_ready($1) as ready, now() as checked_at',
      [id],
    );
    const manualReviewReady = review.rows[0]?.ready === true;
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        ...result.rows[0],
        manualReviewReady,
        manualReviewCheckedAt: review.rows[0]?.checked_at,
        manualReviewBlockers: manualReviewReady
          ? []
          : ['CURRENT_INDEPENDENT_DRIVER_REVIEW_REQUIRED'],
      },
    });
  }),
);

router.patch(
  '/drivers/:driverId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.driverId);
    const input = parse(
      z
        .object({
          fullName: z.string().trim().min(2).max(160).optional(),
          phoneNumber: e164.optional(),
        })
        .refine(
          (value) => Object.keys(value).length > 0,
          'At least one field is required',
        ),
      request.body,
    );
    const found = await pool.query(
      'select owner_business_id from app.drivers where id=$1 and archived_at is null',
      [id],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Driver not found');
    await requireBusiness(
      actor,
      found.rows[0].owner_business_id,
      'FLEET_OPERATOR',
      true,
    );
    const updated = await pool.query(
      `update app.drivers set full_name=coalesce($2,full_name), phone_e164=coalesce($3,phone_e164)
     where id=$1 returning ${driverColumns}`,
      [id, input.fullName ?? null, input.phoneNumber ?? null],
    );
    response.json({ data: updated.rows[0] });
  }),
);

router.delete(
  '/drivers/:driverId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.driverId);
    const found = await pool.query(
      'select owner_business_id from app.drivers where id=$1 and archived_at is null',
      [id],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Driver not found');
    await requireBusiness(
      actor,
      found.rows[0].owner_business_id,
      'FLEET_OPERATOR',
      true,
    );
    const active = await pool.query(
      `select 1 from app.driver_assignments a join app.trips t on t.id=a.trip_id
     where a.driver_id=$1 and a.status in ('PENDING_ACK','ACKNOWLEDGED')
       and t.status in ('AWAITING_ACK','ACKNOWLEDGED','IN_PROGRESS') limit 1`,
      [id],
    );
    if (active.rowCount)
      throw new ApiError(
        409,
        'BUSINESS_CONFLICT',
        'Driver is assigned to an active trip',
      );
    const archived = await transaction(async (client) => {
      const updated = await client.query(
        "update app.drivers set status='DEACTIVATED',archived_at=now(),assigned_vehicle_id=null where id=$1 returning id,public_ref,status,archived_at",
        [id],
      );
      await client.query(
        'update app.driver_sessions set active=false,revoked_at=now() where driver_id=$1 and active',
        [id],
      );
      return updated.rows[0];
    });
    response.json({ data: archived });
  }),
);

router.patch(
  '/drivers/:driverId/email',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driverId = parse(uuid, request.params.driverId);
    const input = parse(
      z.object({ email: z.email().transform((value) => value.toLowerCase()) }),
      request.body,
    );
    const found = await pool.query(
      'select owner_business_id from app.drivers where id=$1',
      [driverId],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Driver not found');
    await requireBusiness(
      actor,
      found.rows[0].owner_business_id,
      'FLEET_OPERATOR',
      true,
    );
    const updated = await pool.query(
      "update app.drivers set email=$2 where id=$1 and status='PENDING_ACTIVATION' and auth_user_id is null returning id,email",
      [driverId, input.email],
    );
    if (!updated.rows[0])
      throw new ApiError(
        409,
        'DRIVER_ALREADY_ACTIVATED',
        'Only pending drivers can change login email',
      );
    response.json({ data: updated.rows[0] });
  }),
);

router.patch(
  '/drivers/:driverId/standing-vehicle',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driverId = parse(uuid, request.params.driverId);
    const input = parse(z.object({ vehicleId: uuid.nullable() }), request.body);
    const found = await pool.query(
      'select owner_business_id from app.drivers where id=$1',
      [driverId],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Driver not found');
    await requireBusiness(
      actor,
      found.rows[0].owner_business_id,
      'FLEET_OPERATOR',
      true,
    );
    const result = await transaction(async (client) => {
      const driver = await client.query(
        'select * from app.drivers where id=$1 for update',
        [driverId],
      );
      if (!driver.rows[0])
        throw new ApiError(404, 'NOT_FOUND', 'Driver not found');
      if (input.vehicleId) {
        const vehicle = await client.query(
          'select * from app.vehicles where id=$1',
          [input.vehicleId],
        );
        if (
          !vehicle.rows[0] ||
          vehicle.rows[0].owner_business_id !== driver.rows[0].owner_business_id
        )
          throw new ApiError(
            400,
            'INVALID_VEHICLE',
            'Vehicle must belong to the same fleet',
          );
        if (vehicle.rows[0].status === 'SUSPENDED')
          throw new ApiError(
            409,
            'VEHICLE_UNAVAILABLE',
            'Suspended vehicle cannot be assigned',
          );
      }
      const updated = await client.query(
        'update app.drivers set assigned_vehicle_id=$2 where id=$1 returning id,assigned_vehicle_id,duty_status,duty_status_updated_at',
        [driverId, input.vehicleId],
      );
      return updated.rows[0];
    });
    response.json({ data: result });
  }),
);

router.get(
  '/driver/dashboard',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor, false);
    const result = await pool.query(
      `select d.id,d.public_ref,d.full_name,d.status,d.kyc_status,d.kyc_submitted_at,d.duty_status,
       d.duty_status_updated_at,d.assigned_vehicle_id,
       sv.id as standing_vehicle_id,sv.registration_number as standing_registration_number,
       sv.status as standing_vehicle_status,sv.verification_status as standing_verification_status
     from app.drivers d left join app.vehicles sv on sv.id=d.assigned_vehicle_id where d.id=$1`,
      [driver.id],
    );
    const row = result.rows[0];
    const manualReviewReady =
      row.kyc_status === 'APPROVED' &&
      (
        await pool.query('select app.manual_driver_ready($1) as ready', [
          driver.id,
        ])
      ).rows[0]?.ready === true;
    const active = await pool.query(
      `select a.id as assignment_id,a.status as assignment_status,a.trip_id,t.public_ref as trip_ref,
       t.status as trip_status,v.id as vehicle_id,v.registration_number,v.status as vehicle_status,
       v.verification_status
     from app.driver_assignments a join app.trips t on t.id=a.trip_id
     join app.vehicles v on v.id=a.vehicle_id
     where a.driver_id=$1 and a.status in ('PENDING_ACK','ACKNOWLEDGED')
     order by a.created_at desc limit 1`,
      [driver.id],
    );
    const assignment = active.rows[0] ?? null;
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        driver: {
          id: row.id,
          publicRef: row.public_ref,
          fullName: row.full_name,
          status: row.status,
          kycStatus: row.kyc_status,
          kycSubmittedAt: row.kyc_submitted_at,
          manualReviewReady,
          dutyStatus: row.duty_status,
          dutyStatusUpdatedAt: row.duty_status_updated_at,
        },
        standingVehicle: row.standing_vehicle_id
          ? {
              id: row.standing_vehicle_id,
              registrationNumber: row.standing_registration_number,
              status: row.standing_vehicle_status,
              verificationStatus: row.standing_verification_status,
            }
          : null,
        activeAssignment: assignment,
        displayVehicle: assignment
          ? {
              id: assignment.vehicle_id,
              registrationNumber: assignment.registration_number,
              status: assignment.vehicle_status,
              verificationStatus: assignment.verification_status,
              source: 'TRIP_ASSIGNMENT',
            }
          : row.standing_vehicle_id
            ? {
                id: row.standing_vehicle_id,
                registrationNumber: row.standing_registration_number,
                status: row.standing_vehicle_status,
                verificationStatus: row.standing_verification_status,
                source: 'STANDING_ASSIGNMENT',
              }
            : null,
      },
    });
  }),
);

router.put(
  '/driver/duty-status',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor, false);
    const input = parse(
      z.object({ dutyStatus: z.enum(['on_duty', 'off_duty', 'break']) }),
      request.body,
    );
    if (input.dutyStatus === 'on_duty') await requireDriver(actor);
    const result = await transaction(async (client) => {
      const locked = await client.query(
        'select * from app.drivers where id=$1 for update',
        [driver.id],
      );
      if (locked.rows[0].duty_status === 'on_trip')
        throw new ApiError(
          409,
          'TRIP_ACTIVE',
          'Trip duty is managed by trip execution',
        );
      if (input.dutyStatus !== 'on_duty') {
        const active = await client.query(
          `select 1 from app.driver_assignments a join app.trips t on t.id=a.trip_id
         where a.driver_id=$1 and a.status='ACKNOWLEDGED' and t.status in ('ACKNOWLEDGED','IN_PROGRESS') limit 1`,
          [driver.id],
        );
        if (active.rowCount)
          throw new ApiError(
            409,
            'ASSIGNMENT_ACTIVE',
            'Finish the acknowledged assignment first',
          );
      }
      const updated = await client.query(
        'update app.drivers set duty_status=$2 where id=$1 returning id,duty_status,duty_status_updated_at',
        [driver.id, input.dutyStatus],
      );
      return updated.rows[0];
    });
    response.json({ data: result });
  }),
);

// Retired: only the platform Admin workflow can decide.
router.post(
  '/drivers/:driverId/demo-kyc',
  asyncRoute(async () => {
    throw new ApiError(
      410,
      'ADMIN_VERIFICATION_REQUIRED',
      `Verification is managed in the ${config.APP_NAME} Admin website`,
    );
  }),
);

router.post(
  '/drivers/:driverId/activation-code',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driverId = parse(uuid, request.params.driverId);
    const driver = await pool.query(
      'select owner_business_id,status from app.drivers where id=$1',
      [driverId],
    );
    if (!driver.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Driver not found');
    await requireBusiness(
      actor,
      driver.rows[0].owner_business_id,
      'FLEET_OPERATOR',
      true,
    );
    if (driver.rows[0].status !== 'PENDING_ACTIVATION')
      throw new ApiError(409, 'ALREADY_ACTIVE', 'Driver is already active');
    const code = randomBytes(16).toString('hex').toUpperCase();
    await transaction(async (client) => {
      await client.query(
        'update app.driver_activation_codes set revoked_at=now() where driver_id=$1 and consumed_at is null and revoked_at is null',
        [driverId],
      );
      await client.query(
        "insert into app.driver_activation_codes (driver_id,code_hash,expires_at) values ($1,$2,now()+interval '24 hours')",
        [driverId, hashCode(code)],
      );
    });
    response.status(201).json({ data: { code, expiresInHours: 24 } });
  }),
);

// Public by design: the driver identifies themself with phone + activation code
// BEFORE any session exists (the OTP round-trip happens after this check).
// Mounted outside requireActor in server.ts.
export const activationChallenge = asyncRoute(async (request, response) => {
  const input = parse(
    z
      .object({
        phoneNumber: e164.optional(),
        email: z
          .email()
          .transform((value) => value.toLowerCase())
          .optional(),
        code: z.string().regex(/^[A-F0-9]{32}$/),
      })
      .refine(
        (value) => Number(!!value.phoneNumber) + Number(!!value.email) === 1,
        'Provide exactly one login identity',
      ),
    request.body,
  );
  // This challenge runs before a Better Auth actor exists. Keep its exact
  // phone/code lookup on the auth-side owner connection; ordinary API traffic
  // remains subject to the actor-scoped runtime role and RLS.
  const valid = await adminTransaction(async (client) => {
    const result = await client.query(
      `select c.* from app.driver_activation_codes c join app.drivers d on d.id=c.driver_id
       where ${input.email ? 'd.email' : 'd.phone_e164'}=$1 and d.status='PENDING_ACTIVATION' and c.consumed_at is null and c.revoked_at is null
       and c.expires_at>now() for update of c`,
      [input.email ?? input.phoneNumber],
    );
    const code = result.rows[0];
    if (!code || code.attempts >= 5) return false;
    if (!matches(hashCode(input.code), code.code_hash)) {
      await client.query(
        'update app.driver_activation_codes set attempts=attempts+1 where id=$1',
        [code.id],
      );
      return false;
    }
    if (input.email) {
      await client.query(
        `insert into app.onboarding_emails (email,purpose,expires_at) values ($1,'DRIVER',now()+interval '10 minutes')
         on conflict (email) do update set purpose='DRIVER',expires_at=excluded.expires_at`,
        [input.email],
      );
    } else {
      await client.query(
        `insert into app.onboarding_phones (phone_e164,purpose,expires_at) values ($1,'DRIVER',now()+interval '10 minutes')
         on conflict (phone_e164) do update set purpose='DRIVER',expires_at=excluded.expires_at`,
        [input.phoneNumber],
      );
    }
    return true;
  });
  if (!valid)
    throw new ApiError(
      403,
      'INVALID_ACTIVATION',
      'Invalid or expired activation code',
    );
  response.json({ data: { canRequestOtp: true, expiresInMinutes: 10 } });
});

router.post(
  '/driver/activate',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    if (
      actor.appScope &&
      actor.appScope !== 'driver' &&
      actor.appScope !== 'legacy'
    )
      throw new ApiError(403, 'WRONG_APP_SESSION', 'Driver sign-in required');
    const input = parse(
      z.object({ code: z.string().regex(/^[A-F0-9]{32}$/) }),
      request.body,
    );
    if (!actor.email && !actor.phoneNumber)
      throw new ApiError(
        403,
        'VERIFIED_IDENTITY_REQUIRED',
        'Verified email or phone required',
      );
    const driver = await transaction(async (client) => {
      const result = await client.query(
        `select d.*,c.id as code_id,c.code_hash,c.attempts,c.expires_at from app.drivers d
       join app.driver_activation_codes c on c.driver_id=d.id
       where ${actor.email ? 'd.email' : 'd.phone_e164'}=$1 and d.status='PENDING_ACTIVATION' and c.consumed_at is null and c.revoked_at is null
       for update of d,c`,
        [actor.email ?? actor.phoneNumber],
      );
      const row = result.rows[0];
      if (!row || row.attempts >= 5 || new Date(row.expires_at) <= new Date())
        return null;
      if (!matches(hashCode(input.code), row.code_hash)) {
        await client.query(
          'update app.driver_activation_codes set attempts=attempts+1 where id=$1',
          [row.code_id],
        );
        return null;
      }
      await client.query(
        'update app.driver_activation_codes set consumed_at=now() where id=$1',
        [row.code_id],
      );
      const updated = await client.query(
        "update app.drivers set auth_user_id=$2,status='ACTIVE' where id=$1 returning id,public_ref,full_name,status,kyc_status",
        [row.id, actor.userId],
      );
      if (actor.email)
        await client.query('delete from app.onboarding_emails where email=$1', [
          actor.email,
        ]);
      else
        await client.query(
          'delete from app.onboarding_phones where phone_e164=$1',
          [actor.phoneNumber],
        );
      await client.query(
        'update app.driver_sessions set active=false,revoked_at=now() where driver_id=$1 and active',
        [row.id],
      );
      await client.query(
        'insert into app.driver_sessions (driver_id,auth_session_id) values ($1,$2)',
        [row.id, actor.sessionId],
      );
      return updated.rows[0];
    });
    if (!driver)
      throw new ApiError(
        403,
        'INVALID_ACTIVATION',
        'Invalid or expired activation code',
      );
    response.json({ data: driver });
  }),
);

async function bindDriverSession(actor: {
  userId: string;
  sessionId: string;
  sessionCreatedAt: Date;
  appScope?: string;
}) {
  if (
    actor.appScope &&
    actor.appScope !== 'driver' &&
    actor.appScope !== 'legacy'
  )
    throw new ApiError(403, 'WRONG_APP_SESSION', 'Driver sign-in required');
  return transaction(async (client) => {
    const driver = await client.query(
      "select * from app.drivers where auth_user_id=$1 and status='ACTIVE' for update",
      [actor.userId],
    );
    if (!driver.rows[0])
      throw new ApiError(403, 'NOT_DRIVER', 'Active driver account required');
    const active = await client.query(
      'select auth_session_id from app.driver_sessions where driver_id=$1 and active for update',
      [driver.rows[0].id],
    );
    if (active.rows[0]?.auth_session_id === actor.sessionId)
      return driver.rows[0];
    if (active.rows[0]) {
      // The runtime role cannot read Better Auth tables. Compare the actual
      // login times through the dedicated auth connection while the driver row
      // lock serializes competing binds.
      const previousAuth = await authPool.query(
        `select "createdAt" from better_auth.session where id=$1 and "userId"=$2`,
        [active.rows[0].auth_session_id, actor.userId],
      );
      if (
        previousAuth.rows[0] &&
        new Date(previousAuth.rows[0].createdAt) >=
          new Date(actor.sessionCreatedAt)
      ) {
        throw new ApiError(
          403,
          'OLDER_SESSION',
          'A newer driver session is active',
        );
      }
    }
    await client.query(
      'update app.driver_sessions set active=false,revoked_at=now() where driver_id=$1 and active',
      [driver.rows[0].id],
    );
    await client.query(
      'insert into app.driver_sessions (driver_id,auth_session_id) values ($1,$2)',
      [driver.rows[0].id, actor.sessionId],
    );
    return driver.rows[0];
  });
}

router.post(
  '/driver/session',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const result = await bindDriverSession(actor);
    response.json({
      data: { driverId: result.id, kycStatus: result.kyc_status },
    });
  }),
);

router.get(
  '/fleet/metrics',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = queryBusinessId(request);
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR');
    const [vehicles, drivers, requests, trips, busy] = await Promise.all([
      pool.query(
        `select count(*)::int as total,
      count(*) filter (where status='AVAILABLE')::int as available,
      count(*) filter (where status='MAINTENANCE')::int as maintenance,
      count(*) filter (where status='UNAVAILABLE')::int as unavailable
      from app.vehicles where owner_business_id=$1 and archived_at is null`,
        [businessId],
      ),
      pool.query(
        `select count(*)::int as total,
      count(*) filter (where duty_status='on_duty')::int as on_duty
      from app.drivers where owner_business_id=$1 and archived_at is null`,
        [businessId],
      ),
      pool.query(
        "select count(*)::int as pending from app.transport_requests where owner_business_id=$1 and status in ('OPEN','ACCEPTED')",
        [businessId],
      ),
      pool.query(
        `select count(*) filter (where status in ('PLANNED','AWAITING_ACK','ACKNOWLEDGED','IN_PROGRESS'))::int as active,
      count(*) filter (where status='DELIVERED' and created_at>=date_trunc('month',now()))::int as monthly_completed
      from app.trips where owner_business_id=$1`,
        [businessId],
      ),
      pool.query(
        `select count(distinct a.vehicle_id)::int as busy
      from app.driver_assignments a join app.trips t on t.id=a.trip_id
      where t.owner_business_id=$1 and a.status in ('PENDING_ACK','ACKNOWLEDGED')
        and t.status in ('AWAITING_ACK','ACKNOWLEDGED','IN_PROGRESS')`,
        [businessId],
      ),
    ]);
    const totalVehicles = vehicles.rows[0].total as number;
    response.json({
      data: {
        totalVehicles,
        activeVehicles: vehicles.rows[0].available,
        maintenanceVehicles: vehicles.rows[0].maintenance,
        unavailableVehicles: vehicles.rows[0].unavailable,
        totalDrivers: drivers.rows[0].total,
        onDutyDrivers: drivers.rows[0].on_duty,
        pendingRequestsCount: requests.rows[0].pending,
        activeTripsCount: trips.rows[0].active,
        monthlyCompletedTrips: trips.rows[0].monthly_completed,
        fleetUtilizationRate: totalVehicles
          ? Math.round(((busy.rows[0].busy as number) / totalVehicles) * 1000) /
            10
          : 0,
      },
    });
  }),
);

export async function requireDriver(
  actor: {
    userId: string;
    sessionId: string;
    sessionCreatedAt: Date;
    appScope?: string;
  },
  requireKyc = true,
): Promise<{ id: string; owner_business_id: string }> {
  if (
    actor.appScope &&
    actor.appScope !== 'driver' &&
    actor.appScope !== 'legacy'
  )
    throw new ApiError(403, 'WRONG_APP_SESSION', 'Driver sign-in required');
  const result = await pool.query(
    `select d.id,d.owner_business_id,d.kyc_status from app.drivers d join app.driver_sessions s on s.driver_id=d.id
     where d.auth_user_id=$1 and d.status='ACTIVE' and s.auth_session_id=$2 and s.active and s.revoked_at is null`,
    [actor.userId, actor.sessionId],
  );
  // The first driver API call after email sign-in establishes this session.
  // The binding helper still rejects an older session after a newer one binds.
  const driver = result.rows[0] ?? (await bindDriverSession(actor));
  if (requireKyc && driver.kyc_status !== 'APPROVED') {
    throw new ApiError(
      403,
      'KYC_REQUIRED',
      'Pending Admin Verification: independent Driver approval required',
    );
  }
  return driver;
}

export default router;
