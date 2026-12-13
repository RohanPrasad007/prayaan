import express from 'express';
import { beforeEach, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({
  role: 'ADMIN' as string | null,
  rows: [] as Record<string, unknown>[],
  bill: null as Record<string, unknown> | null,
  decision: 1,
  query: vi.fn(),
}));
vi.mock('../db.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../db.js')>();
  return {
    ...actual,
    pool: { query: mock.query },
    transaction: async (
      run: (client: { query: typeof mock.query }) => unknown,
    ) => run({ query: mock.query }),
  };
});
vi.mock('../idempotency.js', () => ({
  idempotent: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}));
import platform from './platform.js';
import { type AuthedRequest, errorHandler } from '../http.js';
const uuid = '11111111-1111-4111-8111-111111111111';
beforeEach(() => {
  mock.role = 'ADMIN';
  mock.rows = [];
  mock.bill = null;
  mock.decision = 1;
  mock.query.mockReset();
  mock.query.mockImplementation(async (sql: string) => {
    if (sql.includes('app.platform_role()'))
      return {
        rows: [{ platform_role: mock.role, role: mock.role }],
        rowCount: 1,
      };
    if (sql.includes('insert into app.platform_audit'))
      return { rows: [], rowCount: 1 };
    if (sql.includes('select * from app.eway_bill_records'))
      return {
        rows: mock.bill ? [mock.bill] : [],
        rowCount: mock.bill ? 1 : 0,
      };
    if (sql.includes('select version,applicability'))
      return {
        rows: [{ version: mock.decision, applicability: 'REQUIRED' }],
        rowCount: 1,
      };
    return { rows: mock.rows, rowCount: mock.rows.length };
  });
});
async function call(path: string, body?: object) {
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    (request as AuthedRequest).actor = {
      userId: 'controlled-admin',
      sessionId: 'test',
      sessionCreatedAt: new Date(),
    };
    next();
  });
  app.use(platform, errorHandler);
  const server = app.listen(0),
    address = server.address();
  if (!address || typeof address === 'string') throw Error('No port');
  try {
    const response = await fetch(
      `http://127.0.0.1:${address.port}/platform${path}`,
      {
        method: body ? 'POST' : 'GET',
        headers: {
          'content-type': 'application/json',
          'idempotency-key': uuid,
        },
        body: body ? JSON.stringify(body) : undefined,
      },
    );
    return { status: response.status, body: await response.json() };
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}
it.each(['/eway', '/ratings', '/operations', '/records?type=business&q=test'])(
  'denies a non-roster actor before reading %s',
  async (path) => {
    mock.role = null;
    expect((await call(path)).status).toBe(403);
    expect(mock.query.mock.calls).toHaveLength(1);
  },
);
it.each([
  '/eway?limit=100',
  '/ratings?offset=-1',
  '/operations?type=SQL',
  '/records?type=user&q=secret',
  '/records?type=business&q=x',
])('rejects unbounded or unsupported workspace input %s', async (path) => {
  expect((await call(path)).status).toBe(400);
});
it('caps pagination to the requested scope without disclosing the sentinel row', async () => {
  mock.rows = [
    { id: uuid, status: 'PARTY_SUPPLIED' },
    { id: '22222222-2222-4222-8222-222222222222', status: 'PARTY_SUPPLIED' },
  ];
  const result = await call('/eway?limit=1');
  expect(result.status).toBe(200);
  expect(result.body.data).toHaveLength(1);
  expect(result.body.nextOffset).toBe(1);
});
it('never accepts self-review of party e-way evidence', async () => {
  mock.bill = {
    id: uuid,
    consignment_id: uuid,
    submitted_by: 'controlled-admin',
    status: 'PARTY_SUPPLIED',
    decision_version: 1,
    valid_until: '2030-12-15',
  };
  const result = await call(`/eway/${uuid}/${uuid}/review`, {
    decision: 'MANUALLY_REVIEWED',
    note: 'Controlled inspection reason',
  });
  expect(result.status).toBe(403);
  expect(result.body.error.code).toBe('SELF_REVIEW_FORBIDDEN');
});
it.each(['expired', 'replaced'] as const)(
  'rejects %s party e-way review before updating it',
  async (kind) => {
    mock.bill = {
      id: uuid,
      consignment_id: uuid,
      submitted_by: 'another-actor',
      status: 'PARTY_SUPPLIED',
      decision_version: 1,
      valid_until: kind === 'expired' ? '2020-01-01' : '2030-12-15',
    };
    if (kind === 'replaced') mock.decision = 2;
    const result = await call(`/eway/${uuid}/${uuid}/review`, {
      decision: 'MANUALLY_REVIEWED',
      note: 'Controlled inspection reason',
    });
    expect(result.status).toBe(409);
    expect(result.body.error.code).toBe(
      kind === 'expired' ? 'EWAY_EXPIRED' : 'EWAY_DECISION_CHANGED',
    );
    expect(
      mock.query.mock.calls.some(([sql]) =>
        String(sql).includes('update app.eway_bill_records'),
      ),
    ).toBe(false);
  },
);
