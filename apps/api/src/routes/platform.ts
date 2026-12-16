import { Router } from 'express';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import { ApiError, type AuthedRequest, asyncRoute, parse } from '../http.js';
import platformDocuments from './platform-documents.js';
import platformWorkspace from './platform-workspace.js';
import { platformTriageInputSchema } from './platform-schema.js';
import platformVerifications from './platform-verifications.js';
import { platformFeedback } from './feedback.js';

const router = Router();
const kinds = ['SUPPORT', 'DISPUTE', 'INCIDENT'] as const;
const kindSchema = z.enum(kinds);
const uuid = z.uuid();
const reasonSchema = z.string().trim().min(5).max(500);
const listSchema = z.object({
  kind: kindSchema.optional(),
  status: z.string().max(40).optional(),
  businessId: uuid.optional(),
  olderThanHours: z.coerce.number().int().min(1).max(720).optional(),
  offset: z.coerce.number().int().min(0).max(10000).default(0),
  limit: z.coerce.number().int().min(1).max(50).default(25),
});
const mutationSchema = platformTriageInputSchema;
const staffSchema = z.object({
  userId: z.string().min(1).max(128),
  role: z.enum(['SUPER_ADMIN', 'ADMIN']),
  active: z.boolean(),
  reason: reasonSchema,
});
const hashInput = (input: unknown) =>
  createHash('sha256').update(JSON.stringify(input)).digest('hex');

async function audit(
  actorId: string,
  action: string,
  targetKind?: string,
  targetId?: string,
  reason?: string,
  requestId?: string,
  key?: string,
) {
  await pool.query(
    `insert into app.platform_audit(actor_user_id,action,target_kind,target_id,reason,request_id,idempotency_key)
    values($1,$2,$3,$4,$5,$6,$7)`,
    [
      actorId,
      action,
      targetKind ?? null,
      targetId ?? null,
      reason ?? null,
      requestId ?? null,
      key ?? null,
    ],
  );
}

async function assertCase(kind: (typeof kinds)[number], id: string) {
  const table = {
    SUPPORT: 'driver_support_requests',
    DISPUTE: 'order_disputes',
    INCIDENT: 'incidents',
  }[kind];
  const found = await pool.query(`select 1 from app.${table} where id=$1`, [
    id,
  ]);
  if (!found.rowCount) throw new ApiError(404, 'NOT_FOUND', 'Case not found');
}

router.use('/platform', (request, response, next) => {
  (async () => {
    const actor = (request as AuthedRequest).actor;
    const role = await pool.query<{ platform_role: string | null }>(
      'select app.platform_role() as platform_role',
    );
    const currentRole = role.rows[0]?.platform_role;
    if (!currentRole)
      throw new ApiError(
        403,
        'PLATFORM_ACCESS_REQUIRED',
        'Platform staff access required',
      );
    response.locals.platformRole = currentRole;
    // Privileged access is recorded before returning any platform data.
    await audit(
      actor.userId,
      'ACCESS',
      'ROUTE',
      request.path,
      undefined,
      String(request.id),
    );
    next();
  })().catch(next);
});

router.use(platformDocuments);
router.use(platformFeedback);
router.use(platformVerifications);
router.use(platformWorkspace);

router.get(
  '/platform/me',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    response.json({
      data: {
        userId: actor.userId,
        email: actor.email ?? null,
        role: response.locals.platformRole,
      },
    });
  }),
);

router.get(
  '/platform/overview',
  asyncRoute(async (_request, response) => {
    const [heartbeat, jobs, outbox, cases] = await Promise.all([
      pool.query(
        'select last_completed_at from app.worker_heartbeat where singleton=true',
      ),
      pool.query(`select count(*) filter (where job_status in ('PENDING','RETRY_WAIT'))::int as pending,
      count(*) filter (where job_status in ('FAILED','UNAVAILABLE'))::int as failed from app.integration_jobs`),
      pool.query(`select count(*) filter (where processed_at is null and dead_lettered_at is null)::int as pending,
      count(*) filter (where dead_lettered_at is not null)::int as dead_lettered from app.outbox_events`),
      pool.query(`select (select count(*) from app.driver_support_requests where status='OPEN')::int as support_open,
      (select count(*) from app.order_disputes where status='OPEN')::int as dispute_open,
      (select count(*) from app.incidents where status='OPEN')::int as incident_open`),
    ]);
    const last = heartbeat.rows[0]?.last_completed_at ?? null;
    response.json({
      data: {
        checkedAt: new Date().toISOString(),
        worker: {
          lastCompletedAt: last,
          stale: !last || Date.now() - new Date(last).getTime() > 15 * 60_000,
        },
        jobs: jobs.rows[0],
        outbox: outbox.rows[0],
        cases: cases.rows[0],
      },
    });
  }),
);

router.get(
  '/platform/cases',
  asyncRoute(async (request, response) => {
    const input = parse(listSchema, request.query);
    const result = await pool.query(
      `with cases as (
    select 'SUPPORT'::text kind,s.id,s.status,s.subject title,s.created_at,d.owner_business_id business_id
    from app.driver_support_requests s join app.drivers d on d.id=s.driver_id
    union all select 'DISPUTE',id,status,title,created_at,reported_by_business_id from app.order_disputes
    union all select 'INCIDENT',i.id,i.status,i.category,i.created_at,t.owner_business_id
    from app.incidents i join app.trips t on t.id=i.trip_id
  ) select c.kind,c.id,c.status,c.title,c.created_at,c.business_id,b.public_ref as business_ref,
    t.assigned_to,coalesce(t.internal_state,'OPEN') as internal_state,t.updated_at as triage_updated_at
    from cases c left join app.businesses b on b.id=c.business_id
    left join app.platform_case_triage t on t.case_kind=c.kind and t.case_id=c.id
    where ($1::text is null or c.kind=$1) and ($2::text is null or c.status=$2)
      and ($3::uuid is null or c.business_id=$3)
      and ($4::int is null or c.created_at <= now()-($4::int * interval '1 hour'))
    order by c.created_at desc,c.id desc limit $5 offset $6`,
      [
        input.kind ?? null,
        input.status ?? null,
        input.businessId ?? null,
        input.olderThanHours ?? null,
        input.limit + 1,
        input.offset,
      ],
    );
    response.json({
      data: result.rows.slice(0, input.limit),
      nextOffset:
        result.rows.length > input.limit ? input.offset + input.limit : null,
    });
  }),
);

router.get(
  '/platform/cases/:kind/:id',
  asyncRoute(async (request, response) => {
    const kind = parse(kindSchema, request.params.kind);
    const id = parse(uuid, request.params.id);
    await assertCase(kind, id);
    const queries = {
      SUPPORT: `select s.id,s.status,s.category,s.subject title,s.description,s.created_at,s.updated_at,d.owner_business_id business_id,s.trip_id from app.driver_support_requests s join app.drivers d on d.id=s.driver_id where s.id=$1`,
      DISPUTE: `select id,status,category,title,description,created_at,updated_at,reported_by_business_id business_id,order_id from app.order_disputes where id=$1`,
      INCIDENT: `select i.id,i.status,i.category,i.category title,i.description,i.created_at,t.owner_business_id business_id,i.trip_id from app.incidents i join app.trips t on t.id=i.trip_id where i.id=$1`,
    };
    const [record, triage, notes] = await Promise.all([
      pool.query(queries[kind], [id]),
      pool.query(
        'select assigned_to,internal_state,updated_at from app.platform_case_triage where case_kind=$1 and case_id=$2',
        [kind, id],
      ),
      pool.query(
        'select id,body,created_by,created_at from app.platform_case_notes where case_kind=$1 and case_id=$2 order by created_at desc,id desc limit 50',
        [kind, id],
      ),
    ]);
    response.json({
      data: {
        ...record.rows[0],
        kind,
        assignedTo: triage.rows[0]?.assigned_to ?? null,
        internalState: triage.rows[0]?.internal_state ?? 'OPEN',
        notes: notes.rows,
      },
    });
  }),
);

router.post(
  '/platform/cases/:kind/:id/triage',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const kind = parse(kindSchema, request.params.kind);
    const id = parse(uuid, request.params.id);
    const input = parse(mutationSchema, request.body);
    const key = parse(uuid, request.header('idempotency-key'));
    const requestHash = hashInput({ kind, id, input });
    await assertCase(kind, id);
    const result = await transaction(async (client) => {
      await client.query(
        'select pg_advisory_xact_lock(hashtextextended($1,0))',
        [`${actor.userId}:${input.action}:${key}`],
      );
      const prior = await client.query(
        'select request_hash from app.platform_audit where actor_user_id=$1 and action=$2 and idempotency_key=$3',
        [actor.userId, input.action, key],
      );
      if (prior.rows[0]) {
        if (prior.rows[0].request_hash !== requestHash)
          throw new ApiError(
            409,
            'REQUEST_KEY_REUSED',
            'Idempotency key was used for another request',
          );
        return { replayed: true };
      }
      if (input.action === 'ASSIGN') {
        if (input.assignedTo) {
          const member = await client.query(
            'select app.platform_staff_active($1) as active',
            [input.assignedTo],
          );
          if (!member.rows[0]?.active)
            throw new ApiError(
              400,
              'INVALID_ASSIGNEE',
              'Active platform staff required',
            );
        }
        await client.query(
          `insert into app.platform_case_triage(case_kind,case_id,assigned_to,updated_by)
        values($1,$2,$3,$4) on conflict(case_kind,case_id) do update set assigned_to=excluded.assigned_to,
        updated_by=excluded.updated_by,updated_at=now()`,
          [kind, id, input.assignedTo, actor.userId],
        );
      } else if (input.action === 'STATE') {
        await client.query(
          `insert into app.platform_case_triage(case_kind,case_id,internal_state,updated_by) values($1,$2,$3,$4)
        on conflict(case_kind,case_id) do update set internal_state=excluded.internal_state,updated_by=excluded.updated_by,updated_at=now()`,
          [kind, id, input.state, actor.userId],
        );
      } else {
        await client.query(
          'insert into app.platform_case_notes(case_kind,case_id,body,created_by) values($1,$2,$3,$4)',
          [kind, id, input.body, actor.userId],
        );
      }
      await client.query(
        `insert into app.platform_audit(actor_user_id,action,target_kind,target_id,reason,request_id,idempotency_key,request_hash)
      values($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          actor.userId,
          input.action,
          kind,
          id,
          input.reason,
          String(request.id),
          key,
          requestHash,
        ],
      );
      return { replayed: false };
    });
    response.json({ data: result });
  }),
);

router.get(
  '/platform/lookup',
  asyncRoute(async (request, response) => {
    const input = parse(
      z.object({
        type: z.enum(['business', 'order', 'trip']),
        ref: z.string().trim().min(3).max(100),
      }),
      request.query,
    );
    const table = { business: 'businesses', order: 'orders', trip: 'trips' }[
      input.type
    ];
    const fields = {
      business: 'id,public_ref,name,kind,status,created_at',
      order: 'id,public_ref,buyer_business_id,status,placed_at',
      trip: 'id,public_ref,owner_business_id,status,planned_start_at,planned_end_at,created_at',
    }[input.type];
    const idRef = uuid.safeParse(input.ref).success ? input.ref : null;
    const found = await pool.query(
      `select ${fields} from app.${table} where public_ref=$1 or id=$2::uuid limit 1`,
      [input.ref, idRef],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Reference not found');
    await audit(
      (request as AuthedRequest).actor.userId,
      'LOOKUP',
      input.type.toUpperCase(),
      found.rows[0].id,
      undefined,
      String(request.id),
    );
    let timeline: unknown[] = [];
    if (input.type === 'trip') {
      const events = await pool.query(
        'select kind,created_at from app.trip_events where trip_id=$1 order by created_at desc,id desc limit 50',
        [found.rows[0].id],
      );
      timeline = events.rows;
    } else if (input.type === 'order') {
      const events = await pool.query(
        `select kind,created_at from (
          select 'ORDER_PLACED'::text kind,placed_at created_at from app.orders where id=$1
          union all select 'DISPUTE_REPORTED',created_at from app.order_disputes where order_id=$1
        ) e where created_at is not null order by created_at desc limit 50`,
        [found.rows[0].id],
      );
      timeline = events.rows;
    } else {
      const events = await pool.query(
        `select kind,created_at from (
          select 'BUSINESS_CREATED'::text kind,created_at from app.businesses where id=$1
          union all select 'SUPPORT_REQUEST',s.created_at from app.driver_support_requests s
            join app.drivers d on d.id=s.driver_id where d.owner_business_id=$1
          union all select 'DISPUTE_REPORTED',created_at from app.order_disputes
            where buyer_business_id=$1 or seller_business_id=$1
          union all select 'TRIP_INCIDENT',i.created_at from app.incidents i
            join app.trips t on t.id=i.trip_id where t.owner_business_id=$1
        ) e order by created_at desc limit 50`,
        [found.rows[0].id],
      );
      timeline = events.rows;
    }
    response.json({
      data: { type: input.type, record: found.rows[0], timeline },
    });
  }),
);

router.get(
  '/platform/assignees',
  asyncRoute(async (_request, response) => {
    const result = await pool.query('select * from app.platform_assignees()');
    response.json({ data: result.rows });
  }),
);

router.get(
  '/platform/audit',
  asyncRoute(async (request, response) => {
    if (response.locals.platformRole !== 'SUPER_ADMIN')
      throw new ApiError(403, 'SUPER_ADMIN_REQUIRED', 'Super admin required');
    const offset = parse(
      z.coerce.number().int().min(0).max(10000),
      request.query.offset ?? 0,
    );
    const result = await pool.query(
      'select id,actor_user_id,action,target_kind,target_id,reason,request_id,created_at from app.platform_audit order by created_at desc,id desc limit 51 offset $1',
      [offset],
    );
    response.json({
      data: result.rows.slice(0, 50),
      nextOffset: result.rows.length > 50 ? offset + 50 : null,
    });
  }),
);

router.get(
  '/platform/staff',
  asyncRoute(async (request, response) => {
    if (response.locals.platformRole !== 'SUPER_ADMIN')
      throw new ApiError(403, 'SUPER_ADMIN_REQUIRED', 'Super admin required');
    if (request.query.email) {
      const email = parse(z.email(), request.query.email);
      const result = await pool.query(
        'select * from app.platform_user_by_email($1)',
        [email],
      );
      if (result.rows[0])
        await audit(
          (request as AuthedRequest).actor.userId,
          'STAFF_ACCOUNT_LOOKUP',
          'USER',
          result.rows[0].user_id,
          undefined,
          String(request.id),
        );
      response.json({ data: result.rows[0] ?? null });
      return;
    }
    const result = await pool.query(
      'select * from app.platform_staff_directory()',
    );
    response.json({ data: result.rows });
  }),
);

router.post(
  '/platform/staff',
  asyncRoute(async (request, response) => {
    if (response.locals.platformRole !== 'SUPER_ADMIN')
      throw new ApiError(403, 'SUPER_ADMIN_REQUIRED', 'Super admin required');
    const actor = (request as AuthedRequest).actor;
    const input = parse(staffSchema, request.body);
    const key = parse(uuid, request.header('idempotency-key'));
    const requestHash = hashInput(input);
    const result = await transaction(async (client) => {
      await client.query(
        'select pg_advisory_xact_lock(hashtextextended($1,0))',
        [`${actor.userId}:STAFF_GRANT:${key}`],
      );
      const prior = await client.query(
        'select request_hash from app.platform_audit where actor_user_id=$1 and action=$2 and idempotency_key=$3',
        [actor.userId, 'STAFF_GRANT', key],
      );
      if (prior.rows[0]) {
        if (prior.rows[0].request_hash !== requestHash)
          throw new ApiError(
            409,
            'REQUEST_KEY_REUSED',
            'Idempotency key was used for another request',
          );
        return { replayed: true };
      }
      await client.query(
        'insert into app.platform_audit(actor_user_id,action,target_kind,target_id,reason,request_id,idempotency_key,request_hash) values($1,$2,$3,$4,$5,$6,$7,$8)',
        [
          actor.userId,
          'STAFF_GRANT',
          'USER',
          input.userId,
          input.reason,
          String(request.id),
          key,
          requestHash,
        ],
      );
      try {
        await client.query('select app.set_platform_staff($1,$2,$3)', [
          input.userId,
          input.role,
          input.active,
        ]);
      } catch (error) {
        if (
          error instanceof Error &&
          error.message === 'cannot revoke super admin'
        )
          throw new ApiError(
            409,
            'SUPER_ADMIN_IMMUTABLE',
            'The fixed super admin cannot be revoked',
          );
        if (
          error instanceof Error &&
          [
            'account outside platform roster',
            'fixed platform role required',
          ].includes(error.message)
        )
          throw new ApiError(
            403,
            'FIXED_STAFF_ROSTER',
            'Only the approved role for a roster member is allowed',
          );
        if (
          error instanceof Error &&
          error.message === 'verified user not found'
        )
          throw new ApiError(
            404,
            'VERIFIED_USER_NOT_FOUND',
            'Verified account not found',
          );
        throw error;
      }
      return { replayed: false };
    });
    response.json({ data: result });
  }),
);

export default router;
