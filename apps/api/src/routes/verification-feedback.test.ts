import express from 'express';
import { expect, it, vi } from 'vitest';
const query = vi.hoisted(() => vi.fn());
vi.mock('../db.js', async (original) => ({
  ...(await original<typeof import('../db.js')>()),
  pool: { query },
}));
import feedback from './verification-feedback.js';
import { errorHandler } from '../http.js';
const id = '11111111-1111-4111-8111-111111111111';
it('returns only the narrow feedback response; missing/unauthorized subjects are indistinguishable and invalid kinds fail', async () => {
  const app = express();
  app.use(feedback, errorHandler);
  const server = app.listen(0);
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('No port');
  try {
    const value = {
      status: 'REJECTED',
      decision: 'REJECT',
      reason: 'Replace the unreadable evidence',
      decidedAt: '2026-12-11T10:00:00Z',
      officialVerification: false,
    };
    query.mockResolvedValue({ rows: [{ feedback: value }] });
    let response = await fetch(
      `http://localhost:${address.port}/verification-feedback/VEHICLE/${id}`,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.json()).toEqual({ data: value });
    query.mockResolvedValue({ rows: [{ feedback: null }] });
    response = await fetch(
      `http://localhost:${address.port}/verification-feedback/VEHICLE/${id}`,
    );
    expect(response.status).toBe(404);
    response = await fetch(
      `http://localhost:${address.port}/verification-feedback/OTHER/${id}`,
    );
    expect(response.status).toBe(400);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
