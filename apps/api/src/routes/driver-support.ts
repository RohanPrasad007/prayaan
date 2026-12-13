import { Router } from 'express';
import { pool, transaction } from '../db.js';
import { ApiError, type AuthedRequest, asyncRoute, parse } from '../http.js';
import { requireDriver } from './fleet.js';
import { createDriverSupportRequest } from './driver-support-schema.js';

const router = Router();
const uuid = createDriverSupportRequest.shape.clientRequestId;

router.get(
  '/driver/support-requests',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    await requireDriver(actor, false);
    const result = await pool.query(
      `select id,client_request_id,driver_id,trip_id,category,subject,description,status,created_at,updated_at
     from app.driver_support_requests where auth_user_id=$1
     order by created_at desc,id desc limit 100`,
      [actor.userId],
    );
    response.json({ data: result.rows });
  }),
);

router.get(
  '/driver/support-requests/:requestId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    await requireDriver(actor, false);
    const requestId = parse(uuid, request.params.requestId);
    const result = await pool.query(
      `select id,client_request_id,driver_id,trip_id,category,subject,description,status,created_at,updated_at
     from app.driver_support_requests where id=$1 and auth_user_id=$2`,
      [requestId, actor.userId],
    );
    if (!result.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Support request not found');
    response.json({ data: result.rows[0] });
  }),
);

router.post(
  '/driver/support-requests',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor, false);
    const input = parse(createDriverSupportRequest, request.body);
    if (input.tripId) {
      const assignment = await pool.query(
        'select 1 from app.driver_assignments where trip_id=$1 and driver_id=$2 limit 1',
        [input.tripId, driver.id],
      );
      if (!assignment.rowCount)
        throw new ApiError(404, 'TRIP_NOT_FOUND', 'Assigned trip not found');
    }
    const result = await transaction(async (client) => {
      const inserted = await client.query(
        `insert into app.driver_support_requests
        (client_request_id,auth_user_id,driver_id,trip_id,category,subject,description)
       values ($1,$2,$3,$4,$5,$6,$7)
       on conflict (auth_user_id,client_request_id) do nothing
       returning id,client_request_id,driver_id,trip_id,category,subject,description,status,created_at,updated_at`,
        [
          input.clientRequestId,
          actor.userId,
          driver.id,
          input.tripId ?? null,
          input.category,
          input.subject,
          input.description,
        ],
      );
      if (inserted.rows[0])
        return { record: inserted.rows[0], replayed: false };
      const existing = await client.query(
        `select id,client_request_id,driver_id,trip_id,category,subject,description,status,created_at,updated_at
       from app.driver_support_requests where auth_user_id=$1 and client_request_id=$2`,
        [actor.userId, input.clientRequestId],
      );
      const record = existing.rows[0];
      if (
        !record ||
        record.driver_id !== driver.id ||
        record.trip_id !== (input.tripId ?? null) ||
        record.category !== input.category ||
        record.subject !== input.subject ||
        record.description !== input.description
      ) {
        throw new ApiError(
          409,
          'REQUEST_KEY_REUSED',
          'Client request ID was used for different content',
        );
      }
      return { record, replayed: true };
    });
    response.json({ data: result.record, replayed: result.replayed });
  }),
);

export default router;
