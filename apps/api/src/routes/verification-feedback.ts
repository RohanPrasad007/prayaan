import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db.js';
import { ApiError, asyncRoute, parse } from '../http.js';
import { verificationFeedbackSchema } from './verification-feedback-schema.js';

const router = Router();
router.get(
  '/verification-feedback/:kind/:id',
  asyncRoute(async (request, response) => {
    const kind = parse(z.enum(['DRIVER', 'VEHICLE']), request.params.kind);
    const id = parse(z.uuid(), request.params.id);
    const result = await pool.query(
      'select app.entity_review_feedback($1,$2) as feedback',
      [kind, id],
    );
    const feedback = result.rows[0]?.feedback;
    if (!feedback)
      throw new ApiError(404, 'NOT_FOUND', 'Review feedback unavailable');
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: verificationFeedbackSchema.parse(feedback) });
  }),
);
export default router;
