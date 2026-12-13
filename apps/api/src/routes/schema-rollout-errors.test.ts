import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
vi.mock('../observability.js', () => ({ reportUnexpected: vi.fn() }));
vi.mock('../logging.js', () => ({
  contextualLogger: () => ({ error: vi.fn() }),
}));
import { errorHandler } from '../http.js';
let server: ReturnType<ReturnType<typeof express>['listen']>, base: string;
const cases = [
  {
    code: '42883',
    message: 'function app.order_assignment_display(uuid[]) does not exist',
    status: 503,
  },
  {
    code: '42883',
    message: 'function app.lot_packing_view(uuid) does not exist',
    status: 503,
  },
  {
    code: '42703',
    message: 'column "advance_schedule" of relation "orders" does not exist',
    status: 503,
  },
  {
    code: '42883',
    message: 'function app.unrelated_function(uuid) does not exist',
    status: 500,
  },
  {
    code: '42703',
    message: 'column "unrelated_column" does not exist',
    status: 500,
  },
];
beforeAll(async () => {
  const app = express();
  app.get('/:kind', (req, _res, next) =>
    next(
      Object.assign(new Error(cases[Number(req.params.kind)]!.message), {
        code: cases[Number(req.params.kind)]!.code,
      }),
    ),
  );
  app.use(errorHandler);
  server = app.listen(0);
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => server.close());
it.each(cases.map((c, i) => ({ ...c, index: i })))(
  'reports $message as $status without leaking database detail',
  async ({ index, status }) => {
    const response = await fetch(`${base}/${index}`);
    const body = await response.json();
    expect(response.status).toBe(status);
    expect(body.error.code).toBe(
      status === 503 ? 'SCHEMA_MIGRATION_REQUIRED' : 'INTERNAL_ERROR',
    );
    expect(JSON.stringify(body)).not.toMatch(
      /app\.lot_packing_view|advance_schedule|unrelated_|42883|42703/,
    );
  },
);
