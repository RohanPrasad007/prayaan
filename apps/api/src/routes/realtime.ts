import { Router } from 'express';
import { SignJWT } from 'jose';
import { config } from '../config.js';
import { pool } from '../db.js';
import { ApiError, type AuthedRequest, asyncRoute, parse } from '../http.js';
import { realtimeTopicSchema } from './realtime-token-schema.js';

const router = Router();

router.get(
  '/realtime/token',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const topic = parse(realtimeTopicSchema, request.query.topic);
    if (
      !config.SUPABASE_JWT_SECRET ||
      !config.SUPABASE_URL ||
      !config.SUPABASE_PUBLISHABLE_KEY
    ) {
      throw new ApiError(
        503,
        'REALTIME_UNAVAILABLE',
        'Realtime is not configured',
      );
    }
    const [kind, id] = topic.split(':');
    const found =
      kind === 'offer'
        ? await pool.query(
            "select id from app.offers where id=$1 and status<>'DRAFT'",
            [id],
          )
        : await pool.query('select id from app.trips where id=$1', [id]);
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Channel unavailable');
    const token = await new SignJWT({
      role: 'authenticated',
      prayaan_user_id: actor.userId,
    })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuer('prayaan-api')
      .setAudience('authenticated')
      .setSubject(actor.userId)
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(new TextEncoder().encode(config.SUPABASE_JWT_SECRET));
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        topic,
        token,
        expiresInSeconds: 300,
        supabaseUrl: config.SUPABASE_URL,
        publishableKey: config.SUPABASE_PUBLISHABLE_KEY,
        private: true,
        event: 'changed',
      },
    });
  }),
);

export default router;
