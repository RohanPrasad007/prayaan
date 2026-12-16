import { Router } from 'express';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  asyncRoute,
  parse,
  requireBusiness,
  type AuthedRequest,
} from '../http.js';
import { requireDriver } from './fleet.js';
import {
  feedbackAction,
  feedbackCreate,
  feedbackList,
} from './feedback-schema.js';
import type { PoolClient } from 'pg';

export const feedbackRouter = Router();
export const platformFeedback = Router();
for (const [router, path] of [
  [feedbackRouter, '/feedback'],
  [platformFeedback, '/platform/feedback'],
] as const)
  router.use(path, (_req, res, next) => {
    res.setHeader('Cache-Control', 'private, no-store');
    next();
  });
const fields =
  'id,source,reporter_name,business_id,(select b.name from app.businesses b where b.id=business_id) as business_name,category,subject,description,context_path,reference,status,assigned_to,version,created_at,updated_at';
const hash = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');
async function scope(request: AuthedRequest, businessId?: string) {
  const actor = request.actor;
  const source = actor.appScope;
  if (source === 'driver') {
    await requireDriver(actor, false);
    if (businessId)
      throw new ApiError(
        400,
        'INVALID_SCOPE',
        'Driver feedback does not use a business selection',
      );
    return { source, businessId: null };
  }
  if ((source !== 'vendor' && source !== 'fleet') || !businessId)
    throw new ApiError(
      400,
      'FEEDBACK_SCOPE_REQUIRED',
      'Select the current app and business',
    );
  await requireBusiness(actor, businessId);
  const business = await pool.query(
    'select kind from app.businesses where id=$1',
    [businessId],
  );
  if (
    business.rows[0]?.kind !== (source === 'vendor' ? 'VENDOR' : 'FLEET_OWNER')
  )
    throw new ApiError(
      403,
      'FEEDBACK_SCOPE_REQUIRED',
      'Use the current app business',
    );
  return { source, businessId };
}
async function detail(client: Pick<PoolClient, 'query'>, id: string) {
  const record = await client.query(
    `select ${fields} from app.feedback where id=$1`,
    [id],
  );
  if (!record.rows[0])
    throw new ApiError(404, 'NOT_FOUND', 'Feedback not found');
  const events = await client.query(
    `select id,body,internal,author_kind,status,created_at from app.feedback_events where feedback_id=$1 order by created_at,id`,
    [id],
  );
  return { record: record.rows[0], events: events.rows };
}
function route(admin: boolean) {
  const router = admin ? platformFeedback : feedbackRouter;
  const path = admin ? '/platform/feedback' : '/feedback';
  router.get(
    path,
    asyncRoute(async (req, res) => {
      const input = parse(feedbackList, req.query),
        actor = (req as AuthedRequest).actor;
      const owner = admin
        ? null
        : await scope(req as AuthedRequest, input.businessId);
      const result = await pool.query(
        `select ${fields} from app.feedback
      where ($1::text is null or (auth_user_id=$1 and source=$2 and business_id is not distinct from $3::uuid))
      and ($4::text is null or source=$4) and ($5::text is null or category=$5)
      and ($6::text is null or status=$6) and ($7::timestamptz is null or created_at >= $7)
      and ($10::uuid is null or business_id=$10)
      order by created_at desc,id desc limit $8 offset $9`,
        [
          admin ? null : actor.userId,
          owner?.source ?? null,
          owner?.businessId ?? null,
          input.source ?? null,
          input.category ?? null,
          input.status ?? null,
          input.since ?? null,
          input.limit + 1,
          input.offset,
          admin ? (input.businessId ?? null) : null,
        ],
      );
      res.setHeader('Cache-Control', 'private, no-store');
      res.json({
        data: {
          items: result.rows.slice(0, input.limit),
          nextOffset:
            result.rows.length > input.limit
              ? input.offset + input.limit
              : null,
        },
      });
    }),
  );
  router.get(
    `${path}/:id`,
    asyncRoute(async (req, res) => {
      const id = parse(z.uuid(), req.params.id);
      if (!admin) await own(req as AuthedRequest, id);
      res.setHeader('Cache-Control', 'private, no-store');
      // An Admin who also owns a submission must not expose internal notes via a user route.
      const result = await detail(pool, id);
      if (!admin)
        result.events = result.events.filter((event) => !event.internal);
      res.json({ data: result });
    }),
  );
  router.post(
    `${path}/:id/actions`,
    asyncRoute(async (req, res) => {
      const id = parse(z.uuid(), req.params.id),
        input = parse(feedbackAction, req.body),
        actor = (req as AuthedRequest).actor;
      if (!admin) {
        await own(req as AuthedRequest, id);
        if (
          !input.body ||
          input.internal ||
          input.status ||
          input.assignedTo !== undefined
        )
          throw new ApiError(
            403,
            'FEEDBACK_REPLY_ONLY',
            'Users can reply to their own feedback',
          );
      }
      const fingerprint = hash({ id, input, admin });
      const result = await transaction(async (client) => {
        await client.query(
          'select pg_advisory_xact_lock(hashtextextended($1,0))',
          [`feedback:${actor.userId}`],
        );
        const locked = await client.query(
          'select version,status from app.feedback where id=$1 for update',
          [id],
        );
        if (!locked.rows[0])
          throw new ApiError(404, 'NOT_FOUND', 'Feedback not found');
        const previous = await client.query(
          'select request_hash from app.feedback_events where actor_user_id=$1 and client_request_id=$2',
          [actor.userId, input.clientRequestId],
        );
        if (previous.rows[0]) {
          if (previous.rows[0].request_hash !== fingerprint)
            throw new ApiError(
              409,
              'REQUEST_KEY_REUSED',
              'Request ID was used for different content',
            );
          return detail(client, id);
        }
        if (locked.rows[0].version !== input.expectedVersion)
          throw new ApiError(
            409,
            'FEEDBACK_CHANGED',
            'Feedback changed. Refresh before retrying.',
          );
        const count = await client.query(
          "select count(*)::int as n from app.feedback_events where actor_user_id=$1 and created_at > now()-interval '1 hour'",
          [actor.userId],
        );
        if (count.rows[0].n >= 60)
          throw new ApiError(
            429,
            'FEEDBACK_RATE_LIMIT',
            'Too many feedback updates. Try again later.',
          );
        if (admin && input.assignedTo) {
          const staff = await client.query(
            'select app.platform_staff_active($1) as active',
            [input.assignedTo],
          );
          if (!staff.rows[0]?.active)
            throw new ApiError(
              400,
              'INVALID_ASSIGNEE',
              'Select an active Admin',
            );
        }
        const status = admin
          ? (input.status ?? locked.rows[0].status)
          : 'IN_PROGRESS';
        await client.query(
          `update app.feedback set status=$2,assigned_to=case when $3 then $4 else assigned_to end,version=version+1,updated_at=clock_timestamp() where id=$1`,
          [
            id,
            status,
            admin && input.assignedTo !== undefined,
            input.assignedTo ?? null,
          ],
        );
        await client.query(
          `insert into app.feedback_events(feedback_id,actor_user_id,client_request_id,request_hash,body,internal,author_kind,status) values($1,$2,$3,$4,$5,$6,$7,$8)`,
          [
            id,
            actor.userId,
            input.clientRequestId,
            fingerprint,
            input.body ?? '',
            admin && input.internal,
            admin ? 'ADMIN' : 'USER',
            status,
          ],
        );
        if (admin)
          await client.query(
            "insert into app.platform_audit(actor_user_id,action,target_kind,target_id) values($1,'FEEDBACK_UPDATE','FEEDBACK',$2)",
            [actor.userId, id],
          );
        return detail(client, id);
      });
      if (!admin)
        result.events = result.events.filter((event) => !event.internal);
      res.json({ data: result });
    }),
  );
}
async function own(request: AuthedRequest, id: string) {
  const found = await pool.query(
    'select business_id from app.feedback where id=$1 and auth_user_id=$2',
    [id, request.actor.userId],
  );
  if (!found.rows[0])
    throw new ApiError(404, 'NOT_FOUND', 'Feedback not found');
  const current = await scope(request, found.rows[0].business_id ?? undefined);
  const match = await pool.query(
    'select 1 from app.feedback where id=$1 and source=$2',
    [id, current.source],
  );
  if (!match.rowCount)
    throw new ApiError(404, 'NOT_FOUND', 'Feedback not found');
}
route(false);
route(true);
feedbackRouter.post(
  '/feedback',
  asyncRoute(async (req, res) => {
    const input = parse(feedbackCreate, req.body),
      actor = (req as AuthedRequest).actor;
    const current = await scope(req as AuthedRequest, input.businessId),
      fingerprint = hash({ ...input, source: current.source });
    const result = await transaction(async (client) => {
      await client.query(
        'select pg_advisory_xact_lock(hashtextextended($1,0))',
        [`feedback:${actor.userId}`],
      );
      const prior = await client.query(
        'select id,request_hash from app.feedback where auth_user_id=$1 and client_request_id=$2',
        [actor.userId, input.clientRequestId],
      );
      if (prior.rows[0]) {
        if (prior.rows[0].request_hash !== fingerprint)
          throw new ApiError(
            409,
            'REQUEST_KEY_REUSED',
            'Request ID was used for different feedback',
          );
        return detail(client, prior.rows[0].id);
      }
      const count = await client.query(
        "select count(*)::int as n from app.feedback where auth_user_id=$1 and created_at>now()-interval '1 hour'",
        [actor.userId],
      );
      if (count.rows[0].n >= 10)
        throw new ApiError(
          429,
          'FEEDBACK_RATE_LIMIT',
          'Too many submissions. Try again later.',
        );
      const row = await client.query(
        `insert into app.feedback(auth_user_id,business_id,source,client_request_id,request_hash,category,subject,description,context_path,reference,reporter_name) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,coalesce((select display_name from app.profiles where auth_user_id=$1),$1)) returning id`,
        [
          actor.userId,
          current.businessId,
          current.source,
          input.clientRequestId,
          fingerprint,
          input.category,
          input.subject,
          input.description,
          input.contextPath,
          input.reference,
        ],
      );
      return detail(client, row.rows[0].id);
    });
    // A replay may follow Admin notes on this report. Staff who submit as users
    // still receive only the public conversation on this user-facing endpoint.
    result.events = result.events.filter((event) => !event.internal);
    res.status(201).json({ data: result });
  }),
);
